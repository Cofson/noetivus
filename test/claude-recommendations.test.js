import { test } from "node:test";
import assert from "node:assert/strict";
import { claudeReport } from "../src/claude-report.js";
import { compareReports } from "../src/claude-compare.js";

const at = (min) => new Date(Date.UTC(2026, 11, 1, 10, min)).toISOString();
function msg(
  id,
  {
    min = 0,
    model = "claude-opus-5-5",
    sidechain = false,
    usage,
    content = [],
    session = "s1",
  } = {},
) {
  return {
    type: "assistant",
    sessionId: session,
    timestamp: at(min),
    isSidechain: sidechain,
    message: {
      id,
      model,
      content,
      usage: usage ?? {
        input_tokens: 100,
        cache_read_input_tokens: 50000,
        output_tokens: 1000,
      },
    },
  };
}
const ids = (r) => r.recommendations.map((x) => x.id);

test("recommends cheaper subagents with Sonnet and Haiku upper bounds", () => {
  const events = [
    msg("m1"),
    msg("m2", { sidechain: true }),
    msg("m3", { sidechain: true }),
  ];
  const r = claudeReport([{ events }]);
  const rec = r.recommendations.find((x) => x.id === "subagent-model");
  assert.ok(rec);
  // Opus 5.5 -> Sonnet 5.5 halves input and output prices; cache reads 0.20 -> 0.10.
  const opus = (100 * 4 + 50000 * 0.2 + 1000 * 20) / 1e6;
  assert.ok(Math.abs(rec.estimateUsd - 2 * (opus / 2)) < 1e-12);
  assert.equal(ids(r).includes("main-model"), false); // main session is 33% of cost
  for (const x of r.recommendations) {
    assert.ok(x.actions.length >= 1);
    assert.ok(x.caveat);
  }
});

test("prices idle cache rebuilds as write minus read", () => {
  const rebuild = {
    input_tokens: 100,
    cache_creation_input_tokens: 100000,
    output_tokens: 100,
  };
  const events = [
    msg("m1", { min: 0 }),
    msg("m2", { min: 20, usage: rebuild }),
  ];
  const r = claudeReport([{ events }]);
  assert.equal(r.analysis.cacheRebuilds.afterIdle, 1);
  // Opus 5.5: 5m write $5/MTok, read $0.20/MTok.
  assert.ok(
    Math.abs(r.analysis.cacheRebuilds.avoidableUsd - 0.1 * 4.8) < 1e-12,
  );
  assert.ok(ids(r).includes("idle-cache-rebuild"));
  // The same rebuild one minute later is not attributed to idling.
  const quick = claudeReport([
    { events: [msg("m1"), msg("m2", { min: 1, usage: rebuild })] },
  ]);
  assert.equal(quick.analysis.cacheRebuilds.afterIdle, 0);
  assert.equal(quick.analysis.cacheRebuilds.count, 1);
});

test("recommends trimming dominant Bash output", () => {
  const events = [
    msg("m1", {
      content: [
        {
          type: "tool_use",
          id: "t1",
          name: "Bash",
          input: { command: "npm test" },
        },
      ],
    }),
    {
      type: "user",
      sessionId: "s1",
      timestamp: at(0),
      message: {
        content: [
          {
            type: "tool_result",
            tool_use_id: "t1",
            content: "x".repeat(200000),
          },
        ],
      },
    },
  ];
  const rec = claudeReport([{ events }]).recommendations.find(
    (x) => x.id === "tool-output",
  );
  assert.ok(rec);
  assert.match(rec.actions[0], /quiet/);
});

test("no recommendations for an empty report", () => {
  assert.deepEqual(claudeReport([{ events: [] }]).recommendations, []);
});

test("compares normalized metrics and tracks resolved recommendations", () => {
  const before = claudeReport([
    { events: [msg("m1"), msg("m2", { sidechain: true })] },
  ]);
  const after = claudeReport([
    {
      events: [
        msg("a1", { model: "claude-sonnet-5-5" }),
        msg("a2", { model: "claude-sonnet-5-5", session: "s2" }),
      ],
    },
  ]);
  const c = compareReports(before, after);
  const perMessage = c.rows.find(
    (r) => r.metric === "Cost per API message (USD)",
  );
  assert.equal(perMessage.better, true);
  assert.ok(Math.abs(perMessage.change + 0.5) < 1e-9);
  assert.match(c.verdict, /Lower cost/);
  assert.ok(c.recommendations.resolved.includes("main-model"));
  assert.ok(c.warnings.some((w) => /Small sample/.test(w)));
  assert.throws(() => compareReports({}, after), /not a claude-report/);
});

test("warns when price tables differ", () => {
  const a = claudeReport([{ events: [msg("m1")] }]);
  const b = { ...a, pricing: { ...a.pricing, asOf: "2027-01-01" } };
  assert.ok(compareReports(a, b).warnings.some((w) => /price tables/.test(w)));
});

const user = (toolUseId, content, min = 0, session = "s1") => ({
  type: "user",
  sessionId: session,
  timestamp: at(min),
  message: {
    content: [{ type: "tool_result", tool_use_id: toolUseId, content }],
  },
});
const call = (id, name) => ({ type: "tool_use", id, name, input: {} });

test("measures image data separately from text output", () => {
  const png = {
    type: "image",
    source: { type: "base64", data: "A".repeat(300000) },
  };
  const events = [];
  for (let i = 0; i < 25; i++) {
    events.push(
      msg("m" + i, { min: i, content: [call("t" + i, "mcp__browser__shot")] }),
    );
    events.push(user("t" + i, [png, { type: "text", text: "ok" }], i));
  }
  const r = claudeReport([{ events }]);
  const tool = r.tools[0];
  assert.equal(tool.images, 25);
  assert.equal(tool.outputBytes, 50);
  assert.equal(tool.imageBytes, 25 * 300000);
  assert.ok(ids(r).includes("screenshots"));
});

test("compares Claude Code's own cost only for whole sessions in the window", () => {
  const events = [
    { ...msg("m1", { min: 0 }), timestamp: "2026-11-08T10:00:00Z" },
    msg("m2", { min: 0 }),
    { type: "cost-state", sessionId: "s1", totalCostUSD: 1.23 },
  ];
  const all = claudeReport([{ events }]);
  assert.equal(all.reportedCostUsd, 1.23);
  assert.ok(Math.abs(all.reportedComparableUsd - all.costUsd.total) < 1e-12);
  const windowed = claudeReport([{ events }], { since: "2026-11-09" });
  assert.equal(windowed.reportedCostUsd, null);
  assert.equal(windowed.totals.partialSessions, 1);
});

test("counts a project once per session even if the working directory changes", () => {
  const events = [
    { ...msg("m1"), cwd: "/repo" },
    { ...msg("m2"), cwd: "/repo/sub" },
    { ...msg("m3", { session: "s2" }), cwd: "/other" },
  ];
  assert.equal(claudeReport([{ events }]).totals.projects, 2);
});

test("ranks reliable idle-rebuild savings above model re-pricing and names the 1h cache", () => {
  const rebuild = {
    input_tokens: 10,
    cache_creation_input_tokens: 300000,
    cache_creation: { ephemeral_1h_input_tokens: 300000 },
    output_tokens: 500,
  };
  const r = claudeReport([
    {
      events: [msg("m1", { min: 0 }), msg("m2", { min: 120, usage: rebuild })],
    },
  ]);
  assert.equal(r.recommendations[0].id, "idle-cache-rebuild");
  assert.match(r.recommendations[0].evidence, /1-hour cache/);
  const order = { high: 0, medium: 1, low: 2 };
  const ranks = r.recommendations.map((x) => order[x.confidence]);
  assert.deepEqual(ranks, [...ranks].sort());
  // Within the cache lifetime, a 1h write after 30 minutes is not idle.
  const warm = claudeReport([
    { events: [msg("m1", { min: 0 }), msg("m2", { min: 30, usage: rebuild })] },
  ]);
  assert.equal(warm.analysis.cacheRebuilds.afterIdle, 0);
});

test("does not flag a dominant share of small tool output", () => {
  // Tester report: 41% of text output, but 51 KB in total and 3 KB at most.
  const events = [];
  for (let i = 0; i < 20; i++) {
    events.push(
      msg("m" + i, {
        min: i,
        content: [call("t" + i, "mcp__browser__snapshot")],
      }),
    );
    events.push(user("t" + i, "x".repeat(2600), i));
  }
  const r = claudeReport([{ events }]);
  assert.equal(ids(r).includes("tool-output"), false);
  assert.equal(
    r.signals.some((s) => s.id === "dominant-tool-output"),
    false,
  );
});

test("does not compare tool output across measurement methods", () => {
  const current = claudeReport([
    {
      events: [
        msg("m1", { content: [call("t1", "Bash")] }),
        user("t1", "x".repeat(2048)),
      ],
    },
  ]);
  assert.equal(current.version, 3);
  // An early version 2 report: same shape, but image bytes were in outputBytes
  // and tool rows had no images field.
  const old = {
    ...current,
    version: 2,
    tools: current.tools.map(({ images, imageBytes, ...rest }) => ({
      ...rest,
      outputBytes: rest.outputBytes + 2e6,
    })),
  };
  const c = compareReports(old, current);
  const row = c.rows.find((r) => r.metric === "Tool output KB per tool call");
  assert.equal(row.before, null);
  assert.equal(row.change, null);
  assert.ok(c.warnings.some((w) => /measure tool output differently/.test(w)));
  assert.ok(c.warnings.some((w) => /different report versions/.test(w)));
  // A version 2 report that already measured text only is comparable.
  const v2Text = { ...current, version: 2 };
  const same = compareReports(v2Text, current);
  assert.notEqual(
    same.rows.find((r) => r.metric === "Tool output KB per tool call").before,
    null,
  );
});

test("picks Claude Code's latest cost by timestamp, not file order", () => {
  const events = [
    msg("m1"),
    {
      type: "cost-state",
      sessionId: "s1",
      timestamp: "2026-12-01T12:00:00Z",
      totalCostUSD: 2.5,
    },
    {
      type: "cost-state",
      sessionId: "s1",
      timestamp: "2026-12-01T11:00:00Z",
      totalCostUSD: 1.0,
    },
  ];
  assert.equal(claudeReport([{ events }]).reportedCostUsd, 2.5);
  // Without timestamps the largest cumulative value wins.
  const untimed = [
    msg("m1"),
    { type: "cost-state", sessionId: "s1", totalCostUSD: 2.5 },
    { type: "cost-state", sessionId: "s1", totalCostUSD: 1.0 },
  ];
  assert.equal(claudeReport([{ events: untimed }]).reportedCostUsd, 2.5);
});

test("reports no change when two periods are identical", () => {
  const r = claudeReport([{ events: [msg("m1"), msg("m2")] }]);
  const c = compareReports(r, r);
  assert.match(c.verdict, /No meaningful change/);
  assert.ok(c.rows.every((row) => row.better === null));
});

test("reconciles per session and detects restarted cost counters", () => {
  const cs = (usd, min) => ({
    type: "cost-state",
    sessionId: "s1",
    timestamp: at(min),
    totalCostUSD: usd,
  });
  const first = [msg("m1", { min: 0 }), cs(1.0, 1), cs(2.0, 2)];
  // Resumed later in a new process: Claude Code's counter starts again.
  const resumed = [
    msg("m2", { min: 90 }),
    cs(0.5, 91),
    cs(0.8, 92),
    {
      type: "system",
      subtype: "compact_boundary",
      sessionId: "s1",
      timestamp: at(93),
    },
  ];
  const r = claudeReport([{ events: first }, { events: resumed }]);
  const row = r.reconciliation[0];
  assert.equal(row.reportedUsd, 0.8);
  assert.equal(row.resets, 1);
  assert.ok(Math.abs(row.segmentsUsd - 2.8) < 1e-12);
  assert.equal(row.files, 2);
  assert.equal(row.compactions, 1);
  assert.equal(row.messages, 2);
  assert.match(row.id, /^[0-9a-f]{8}$/);
});

test("gives PowerShell-specific output advice", () => {
  const events = [
    msg("m1", { content: [call("t1", "PowerShell")] }),
    user("t1", "x".repeat(300 * 1024)),
  ];
  const rec = claudeReport([{ events }]).recommendations.find(
    (x) => x.id === "tool-output",
  );
  assert.match(rec.actions[0], /Select-Object/);
});

test("estimates compaction requests from the context they compacted", () => {
  // Sonnet 5.5: a 250k-token context read uncached at $2/MTok = $0.50.
  const usage = {
    input_tokens: 10,
    cache_read_input_tokens: 249990,
    output_tokens: 100,
  };
  const events = [
    msg("m1", { min: 0, model: "claude-sonnet-5-5", usage }),
    {
      type: "system",
      subtype: "compact_boundary",
      sessionId: "s1",
      timestamp: at(1),
    },
    msg("m2", {
      min: 2,
      model: "claude-sonnet-5-5",
      usage: { input_tokens: 10, output_tokens: 10 },
    }),
    {
      type: "cost-state",
      sessionId: "s1",
      timestamp: at(3),
      totalCostUSD: 0.6,
    },
  ];
  const r = claudeReport([{ events }]);
  assert.equal(r.analysis.compactions.count, 1);
  assert.equal(r.analysis.compactions.estimated, 1);
  assert.ok(Math.abs(r.analysis.compactions.estimatedUsd - 0.5) < 1e-9);
  const row = r.reconciliation[0];
  assert.ok(Math.abs(row.compactionEstUsd - 0.5) < 1e-9);
  assert.ok(Math.abs(row.oursWithCompactionsUsd - (row.oursUsd + 0.5)) < 1e-9);
  // Our raw estimate is far below Claude Code's; with compactions it is close.
  assert.ok(Math.abs(row.diffWithCompactionsPct) < Math.abs(row.diffPct));
});

test("nets the cost of /compact out of idle-rebuild savings", () => {
  const big = {
    input_tokens: 10,
    cache_read_input_tokens: 300000,
    output_tokens: 100,
  };
  const rebuild = {
    input_tokens: 10,
    cache_creation_input_tokens: 300000,
    cache_creation: { ephemeral_1h_input_tokens: 300000 },
    output_tokens: 100,
  };
  const r = claudeReport([
    {
      events: [
        msg("m1", { min: 0, model: "claude-sonnet-5-5", usage: big }),
        msg("m2", { min: 120, model: "claude-sonnet-5-5", usage: rebuild }),
      ],
    },
  ]);
  const rb = r.analysis.cacheRebuilds;
  // Sonnet 5.5: 1h write $4/MTok vs read $0.10 -> $1.17 avoidable on 300k;
  // /compact first costs one uncached read of ~300k at $2/MTok -> ~$0.60.
  assert.ok(Math.abs(rb.avoidableUsd - 0.3 * 3.9) < 1e-9);
  assert.ok(rb.netIfCompactUsd < rb.avoidableUsd);
  assert.ok(
    Math.abs(rb.netIfCompactUsd - (0.3 * 3.9 - (300010 * 2) / 1e6)) < 1e-9,
  );
  const rec = r.recommendations.find((x) => x.id === "idle-cache-rebuild");
  assert.match(rec.actions[0], /new session/);
  assert.match(rec.estimateNote, /by running \/compact/);
});
