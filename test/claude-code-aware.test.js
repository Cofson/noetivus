import { test } from "node:test";
import assert from "node:assert/strict";
import {
  claudeReport,
  compactEvent,
  compareVersions,
} from "../src/claude-report.js";
import { mergeReports } from "../src/claude-merge.js";

// One assistant request. write/read in tokens; oneHour puts writes on the 1h cache.
let n = 0;
const req = (
  minute,
  { write = 0, read = 0, input = 1000, oneHour = true, model, ...extra } = {},
) => ({
  type: "assistant",
  sessionId: extra.sessionId ?? "s1",
  cwd: "/work/app",
  isSidechain: extra.isSidechain ?? false,
  version: extra.version,
  timestamp: new Date(Date.UTC(2026, 11, 1, 9) + minute * 60e3).toISOString(),
  message: {
    id: "m" + n++,
    model: model ?? "claude-opus-5-5",
    content: [],
    usage: {
      input_tokens: input,
      cache_read_input_tokens: read,
      cache_creation_input_tokens: write,
      cache_creation: oneHour ? { ephemeral_1h_input_tokens: write } : {},
      output_tokens: 2000,
    },
  },
});
const boundary = (minute, sessionId = "s1") => ({
  type: "system",
  subtype: "compact_boundary",
  sessionId,
  timestamp: new Date(Date.UTC(2026, 11, 1, 9) + minute * 60e3).toISOString(),
});
const report = (events) => claudeReport([{ events }]);
const ids = (r) => r.recommendations.map((x) => x.id);

test("compares Claude Code versions numerically", () => {
  assert.ok(compareVersions("2.1.290", "2.1.289") > 0);
  assert.ok(compareVersions("2.1.1000", "2.1.999") > 0);
  assert.equal(compareVersions("2.1.290", "2.1.290"), 0);
  assert.ok(compareVersions("2.2", "2.1.999") > 0);
});

test("REQ-001: records version range and sessions with idle compaction", () => {
  const r = report([
    req(0, { write: 30000, version: "2.1.280" }),
    req(1, { read: 30000, version: "2.1.281" }),
    req(0, { write: 30000, sessionId: "s2", version: "2.1.352" }),
    req(0, { write: 30000, sessionId: "s3" }),
  ]);
  const cc = r.analysis.claudeCode;
  assert.equal(cc.minVersion, "2.1.281");
  assert.equal(cc.maxVersion, "2.1.352");
  assert.equal(cc.sessions, 3);
  assert.equal(cc.unknownVersion, 1);
  assert.equal(cc.withIdleCompaction, 1);
});

test("REQ-002/003: an idle rebuild on an old version recommends updating", () => {
  const v = "2.1.280";
  const r = report([
    req(0, { write: 250000, version: v }),
    req(5, { read: 250000, version: v }),
    req(130, { write: 250000, version: v }), // after a 2h break
  ]);
  const rb = r.analysis.cacheRebuilds;
  assert.equal(rb.causes.ttlExpired.count, 1);
  assert.equal(rb.idleCompaction.oldVersion.count, 1);
  assert.equal(rb.afterIdle, 1);
  // 250k tokens: $8/M write (1h) minus $0.20/M read = $1.95.
  assert.ok(Math.abs(rb.idleCompaction.oldVersion.avoidableUsd - 1.95) < 1e-9);
  assert.ok(ids(r).includes("update-claude-code"));
  assert.ok(!ids(r).includes("idle-compaction-off"));
  // Covered by the update: the habit advice is not repeated.
  assert.ok(!ids(r).includes("idle-cache-rebuild"));
  const rec = r.recommendations.find((x) => x.id === "update-claude-code");
  assert.match(rec.evidence, /2\.1\.280/);
});

test("REQ-003: eligible rebuilds on a new version point at idle compaction settings", () => {
  const v = "2.1.352";
  const r = report([
    req(0, { write: 250000, version: v }),
    req(130, { write: 250000, version: v }),
  ]);
  assert.equal(r.analysis.cacheRebuilds.idleCompaction.eligible.count, 1);
  assert.ok(ids(r).includes("idle-compaction-off"));
  assert.ok(!ids(r).includes("update-claude-code"));
});

test("REQ-003: small contexts and unknown versions keep the habit advice", () => {
  const small = report([
    req(0, { write: 100000, version: "2.1.352" }),
    req(130, { write: 100000, version: "2.1.352" }),
  ]);
  assert.equal(
    small.analysis.cacheRebuilds.idleCompaction.belowThreshold.count,
    1,
  );
  assert.ok(ids(small).includes("idle-cache-rebuild"));
  const unknown = report([
    req(0, { write: 250000 }),
    req(130, { write: 250000 }),
  ]);
  assert.equal(
    unknown.analysis.cacheRebuilds.idleCompaction.unknownVersion.count,
    1,
  );
  assert.ok(ids(unknown).includes("idle-cache-rebuild"));
});

test("REQ-002: classifies rebuilds after compaction and after a model switch", () => {
  const r = report([
    req(0, { write: 250000 }),
    boundary(70),
    req(130, { write: 40000 }), // the summary re-cached after compaction
    req(131, { read: 40000 }),
    req(132, { write: 45000, model: "claude-sonnet-5-5" }),
    req(133, { write: 45000, model: "claude-sonnet-5-5" }), // no clear cause
  ]);
  const c = r.analysis.cacheRebuilds.causes;
  assert.equal(c.afterCompaction.count, 1);
  assert.equal(c.ttlExpired.count, 0);
  assert.equal(c.modelChanged.count, 1);
  assert.equal(c.unexplained.count, 1);
  // A rebuild after compaction is not counted as caused by the break.
  assert.equal(r.analysis.cacheRebuilds.afterIdle, 0);
  // Detection itself is unchanged: three rebuilds in total.
  assert.equal(r.analysis.cacheRebuilds.count, 3);
});

test("REQ-002: a subagent's first request is compared with its own chain", () => {
  const r = report([
    req(0, { write: 30000 }),
    req(1, { write: 30000, isSidechain: true, model: "claude-haiku-5-5" }),
  ]);
  const c = r.analysis.cacheRebuilds.causes;
  assert.equal(c.modelChanged.count, 0);
});

test("REQ-004: infers idle compactions from the gap before the marker", () => {
  const r = report([
    req(0, { write: 250000 }),
    boundary(55),
    req(120, { write: 30000 }),
    req(121, { read: 30000 }),
    boundary(125), // right after activity: not idle
  ]);
  assert.equal(r.analysis.compactions.count, 2);
  assert.equal(r.analysis.compactions.idleInferred, 1);
});

test("REQ-005: what-if for the one-hour cache nets savings against higher writes", () => {
  const events = [
    req(0, { write: 200000, oneHour: false, version: "2.1.352" }),
  ];
  // Four breaks of 20 minutes, each re-caching 200k on the 5-minute cache.
  for (let i = 1; i <= 4; i++)
    events.push(
      req(i * 20, { write: 200000, oneHour: false, version: "2.1.352" }),
    );
  const r = report(events);
  const tw = r.analysis.cacheTtlWhatIf;
  assert.equal(tw.rebuildsCovered, 4);
  assert.equal(tw.sessions, 1);
  // Saved: 4 x 200k x ($5 - $0.20)/M = $3.84. Extra: 5 x 200k x ($8 - $5)/M = $3.00.
  assert.ok(Math.abs(tw.savingsUsd - 3.84) < 1e-9);
  assert.ok(Math.abs(tw.extraWriteUsd - 3.0) < 1e-9);
  assert.ok(Math.abs(tw.netUsd - 0.84) < 1e-9);
  // Net below $1: not recommended.
  assert.ok(!ids(r).includes("cache-ttl"));

  for (let i = 5; i <= 12; i++)
    events.push(
      req(i * 20, { write: 200000, oneHour: false, version: "2.1.352" }),
    );
  const more = report(events);
  assert.ok(more.analysis.cacheTtlWhatIf.netUsd >= 1);
  assert.ok(ids(more).includes("cache-ttl"));
  assert.equal(
    more.analysis.cacheRebuilds.idleCompaction.fiveMinuteCache.count,
    12,
  );
});

test("REQ-006: main-model advice no longer suggests switching mid-session", () => {
  const events = [];
  for (let i = 0; i < 5; i++) events.push(req(i, { read: 50000 }));
  const rec = report(events).recommendations.find((x) => x.id === "main-model");
  assert.ok(rec);
  assert.match(rec.actions.join(" "), /start of a task/);
});

test("REQ-007: team merge sums nested causes and keeps the version range", () => {
  const a = report([
    req(0, { write: 250000, version: "2.1.280" }),
    req(130, { write: 250000, version: "2.1.280" }),
  ]);
  const b = report([
    req(0, { write: 250000, version: "2.1.352", sessionId: "s9" }),
    req(130, { write: 250000, version: "2.1.352", sessionId: "s9" }),
  ]);
  const m = mergeReports([a, b], ["a", "b"]);
  assert.equal(m.analysis.cacheRebuilds.causes.ttlExpired.count, 2);
  assert.equal(m.analysis.cacheRebuilds.idleCompaction.oldVersion.count, 1);
  assert.equal(m.analysis.cacheRebuilds.idleCompaction.eligible.count, 1);
  assert.equal(m.analysis.claudeCode.minVersion, "2.1.280");
  assert.equal(m.analysis.claudeCode.maxVersion, "2.1.352");
  // An older member report without the new fields makes them null, not wrong.
  const old = structuredClone(a);
  delete old.analysis.cacheRebuilds.causes;
  delete old.analysis.claudeCode;
  const mixed = mergeReports([old, b], ["a", "b"]);
  assert.equal(mixed.analysis.cacheRebuilds.causes, null);
  assert.equal(mixed.analysis.claudeCode, null);
  assert.ok(Array.isArray(mixed.recommendations));
});

test("compactEvent keeps the version and the compaction trigger only", () => {
  const e = compactEvent({
    type: "system",
    subtype: "compact_boundary",
    sessionId: "s1",
    timestamp: "2026-12-01T10:00:00Z",
    version: "2.1.352",
    content: "Conversation compacted",
    compactMetadata: { trigger: "auto", preTokens: 250000, secret: "x" },
  });
  assert.equal(e.version, "2.1.352");
  assert.deepEqual(e.compactMetadata, { trigger: "auto" });
  assert.equal(e.content, undefined);
});
