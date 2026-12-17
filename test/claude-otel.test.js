import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import {
  parseOtelLogs,
  otelToEvents,
  groupRecords,
  costBySource,
  isMain,
} from "../src/claude-otel.js";
import { claudeReport } from "../src/claude-report.js";
import { createReceiver } from "../src/otel-receiver.js";

const kv = (key, v) => ({
  key,
  value:
    typeof v === "number"
      ? Number.isInteger(v)
        ? { intValue: String(v) }
        : { doubleValue: v }
      : { stringValue: v },
});
// One OTLP/JSON log record for a Claude Code api_request event.
const record = (a) => ({
  timeUnixNano: "1764583200000000000",
  body: { stringValue: "claude_code.api_request" },
  attributes: Object.entries({ "event.name": "api_request", ...a }).map(
    ([k, v]) => kv(k, v),
  ),
});
const exportDoc = (records, resource = {}) => ({
  resourceLogs: [
    {
      resource: {
        attributes: Object.entries({
          "service.name": "claude-code",
          "host.name": "alice-laptop",
          ...resource,
        }).map(([k, v]) => kv(k, v)),
      },
      scopeLogs: [{ logRecords: records }],
    },
  ],
});
const req = (minute, extra = {}) => ({
  "event.timestamp": new Date(
    Date.UTC(2026, 11, 1, 9) + minute * 60e3,
  ).toISOString(),
  "session.id": "sess-1",
  "user.email": "alice@example.com",
  model: "claude-opus-5-5",
  query_source: "repl_main_thread",
  input_tokens: 1000,
  output_tokens: 2000,
  cache_read_tokens: 0,
  cache_creation_tokens: 0,
  cost_usd: 0,
  request_id: "req_" + minute + (extra.suffix ?? ""),
  ...extra,
});

test("parses OTLP/JSON exports and keeps only api_request attributes", () => {
  const doc = exportDoc(
    [
      record(req(0, { cache_creation_tokens: 50000, cost_usd: 0.29 })),
      {
        body: { stringValue: "claude_code.user_prompt" },
        attributes: [kv("event.name", "user_prompt"), kv("prompt", "secret")],
      },
    ],
    { "team.id": "platform" },
  );
  const { records, skipped } = parseOtelLogs(JSON.stringify(doc));
  assert.equal(skipped, 0);
  assert.equal(records.length, 1);
  const r = records[0];
  assert.equal(r.cache_creation_tokens, 50000);
  assert.equal(r.cost_usd, 0.29);
  assert.equal(r["team.id"], "platform");
  // Host and service details, prompts and event names are dropped.
  assert.equal(r["host.name"], undefined);
  assert.equal(r.prompt, undefined);
  assert.equal(r["event.name"], undefined);
});

test("reads line-delimited files and counts bad lines", () => {
  const text = [
    JSON.stringify(exportDoc([record(req(0))])),
    "not json",
    JSON.stringify({ event: "api_request", attrs: req(1) }),
    JSON.stringify({ resourceLogs: [] }),
  ].join("\n");
  const { records, skipped } = parseOtelLogs(text);
  assert.equal(records.length, 2);
  assert.equal(skipped, 2);
});

test("falls back to the record time when event.timestamp is missing", () => {
  const a = req(0);
  delete a["event.timestamp"];
  const { records } = parseOtelLogs(JSON.stringify(exportDoc([record(a)])));
  assert.equal(records[0]["event.timestamp"], "2025-12-01T10:00:00.000Z");
});

test("classifies query_source like Claude Code's telemetry reference", () => {
  assert.equal(isMain("repl_main_thread"), true);
  assert.equal(isMain("repl_main_thread:outputStyle:x"), true);
  assert.equal(isMain("sdk"), true);
  assert.equal(isMain("agent:Explore"), false);
  assert.equal(isMain("compact"), false);
  const by = costBySource([
    req(0, { cost_usd: 1 }),
    req(1, { query_source: "agent:custom", cost_usd: 0.5 }),
    req(2, { query_source: "subagent", cost_usd: 0.25 }),
    req(3, { query_source: "compact", cost_usd: 0.4 }),
    req(4, { query_source: "auto_mode", cost_usd: 0.1 }),
  ]);
  assert.deepEqual(Object.keys(by).sort(), [
    "auxiliary",
    "compaction",
    "main",
    "subagent",
  ]);
  assert.equal(by.subagent.requests, 2);
  assert.equal(by.subagent.costUsd, 0.75);
});

test("telemetry becomes a report whose cost check uses Claude Code's cost_usd", () => {
  // 250k written to the 1h cache on Opus 5.5: $2.00 write + $0.004 input + $0.04 output.
  const records = [
    req(0, {
      cache_creation_tokens: 250000,
      cache_creation_1h_tokens: 250000,
      cost_usd: 2.044,
    }),
    req(1, { cache_read_tokens: 250000, cost_usd: 0.094 }),
    // Compaction request: logged with usage in telemetry.
    req(2, {
      query_source: "compact",
      input_tokens: 250000,
      cost_usd: 1.04,
    }),
  ];
  const r = claudeReport([{ events: otelToEvents(records) }], {
    compactionsLogged: true,
  });
  assert.equal(r.totals.messages, 3);
  assert.equal(r.analysis.compactions.count, 1);
  // Already priced from telemetry: no extra estimate.
  assert.equal(r.analysis.compactions.estimatedUsd, 0);
  assert.ok(Math.abs(r.costUsd.total - 3.178) < 1e-9);
  assert.ok(Math.abs(r.reportedCostUsd - 3.178) < 1e-9);
  assert.equal(r.reconciliation[0].compactionEstUsd, 0);
});

test("splits cache writes into 5-minute and 1-hour from either attribute", () => {
  const ev = otelToEvents([
    req(0, { cache_creation_tokens: 1000, cache_creation_5m_tokens: 400 }),
  ]);
  assert.equal(
    ev[0].message.usage.cache_creation.ephemeral_1h_input_tokens,
    600,
  );
});

test("groups by hashed user or by an admin's resource attribute", () => {
  const recs = [
    req(0, { "team.id": "platform" }),
    req(1, { "user.email": "bob@example.com", "team.id": "platform" }),
    req(2, { "user.email": "carol@example.com", "team.id": "mobile" }),
  ];
  const byUser = groupRecords(recs);
  assert.equal(byUser.size, 3);
  for (const k of byUser.keys()) assert.match(k, /^user-[0-9a-f]{8}$/);
  const byTeam = groupRecords(recs, "team.id");
  assert.deepEqual([...byTeam.keys()].sort(), ["mobile", "platform"]);
});

test("receiver stores minimized api_request events and enforces its limits", async () => {
  const dir = mkdtempSync(join(tmpdir(), "nv-otel-"));
  const out = join(dir, "events.jsonl");
  assert.throws(() => createReceiver({ out, host: "0.0.0.0" }), /set a token/);
  const { server, stats } = createReceiver({ out, token: "s3cret" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, headers = {}) =>
    fetch(url + path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer s3cret",
        ...headers,
      },
      body,
    });
  try {
    const doc = exportDoc([
      record({ ...req(0), prompt: "do not store" }),
      record(req(1)),
    ]);
    assert.equal((await post("/v1/logs", JSON.stringify(doc))).status, 200);
    assert.equal((await post("/v1/metrics", "{}")).status, 200);
    assert.equal(
      (await post("/v1/logs", "x", { authorization: "Bearer wrong" })).status,
      401,
    );
    assert.equal(
      (
        await post("/v1/logs", "x", {
          "content-type": "application/x-protobuf",
        })
      ).status,
      415,
    );
    assert.equal((await post("/v2/x", "{}")).status, 404);
    const lines = readFileSync(out, "utf8").trim().split("\n");
    assert.equal(lines.length, 2);
    assert.ok(!lines.join("").includes("do not store"));
    assert.ok(!lines.join("").includes("alice-laptop"));
    // Identity is stored hashed by default.
    assert.ok(!lines.join("").includes("alice@example.com"));
    assert.match(JSON.parse(lines[0]).attrs["user.email"], /^h:[0-9a-f]{16}$/);
    assert.equal(stats.stored, 2);
  } finally {
    server.close();
  }
});

test("claude-report --otel --group-by user prints a team report without emails", () => {
  const dir = mkdtempSync(join(tmpdir(), "nv-otel-cli-"));
  const file = join(dir, "events.jsonl");
  const lines = [
    req(0, { cache_creation_tokens: 50000, cost_usd: 0.29 }),
    req(1, { cache_read_tokens: 50000, cost_usd: 0.05 }),
    req(0, {
      "user.email": "bob@example.com",
      "session.id": "sess-2",
      cache_creation_tokens: 30000,
      cost_usd: 0.18,
      suffix: "b",
    }),
  ].map((attrs) => JSON.stringify({ event: "api_request", attrs }));
  writeFileSync(file, lines.join("\n") + "\n");
  const json = execFileSync(
    process.execPath,
    [
      "scripts/claude-report.js",
      "--otel",
      file,
      "--all",
      "--group-by",
      "user",
      "--json",
    ],
    { encoding: "utf8" },
  );
  assert.ok(!json.includes("example.com"));
  const r = JSON.parse(json);
  assert.equal(r.members.length, 2);
  assert.equal(r.totals.messages, 3);
  assert.equal(r.otel.requests, 3);
  assert.equal(r.otel.groupBy, "user");
  const text = execFileSync(
    process.execPath,
    ["scripts/claude-report.js", "--otel", file, "--all"],
    { encoding: "utf8" },
  );
  assert.match(text, /Requests by source/);
  assert.ok(existsSync(file));
});
