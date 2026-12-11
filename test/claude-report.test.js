import { test } from "node:test";
import assert from "node:assert/strict";
import { claudeReport, parseJsonl } from "../src/claude-report.js";
import { messageCost, priceKey } from "../src/claude-pricing.js";

const base = {
  sessionId: "session-1",
  cwd: "/Users/alice/secret-project",
  isSidechain: false,
};
const assistant = (id, content, usage, extra = {}) => ({
  ...base,
  type: "assistant",
  timestamp: "2026-12-01T10:00:00.000Z",
  message: { id, model: "claude-opus-5-5", role: "assistant", content, usage },
  ...extra,
});
const result = (toolUseId, content) => ({
  ...base,
  type: "user",
  timestamp: "2026-12-01T10:00:01.000Z",
  message: {
    role: "user",
    content: [{ type: "tool_result", tool_use_id: toolUseId, content }],
  },
});
const use = (id, name, input) => ({ type: "tool_use", id, name, input });
const u = {
  input_tokens: 10000,
  cache_read_input_tokens: 40000,
  output_tokens: 15000,
};

test("prices match the documented worked example", () => {
  // platform.claude.com pricing: Opus 5.5, 10k uncached + 40k cache reads + 15k output.
  const c = messageCost("claude-opus-5-5", u);
  assert.ok(Math.abs(c.total - 0.348) < 1e-12);
  assert.equal(priceKey("claude-opus-4-8-20260528"), "claude-opus-4-8");
  assert.equal(
    priceKey("us.anthropic.claude-sonnet-4-5-20250929-v1:0"),
    "claude-sonnet-4-5",
  );
  assert.equal(priceKey("claude-sonnet-5-5[1m]"), "claude-sonnet-5-5");
  assert.equal(priceKey("<synthetic>"), null);
});

test("prices 1h cache writes, Haiku long prompts, fast mode and US geo", () => {
  const w = {
    input_tokens: 0,
    cache_creation_input_tokens: 1e6,
    output_tokens: 0,
  };
  assert.equal(messageCost("claude-opus-5-5", w).total, 5);
  assert.equal(
    messageCost("claude-opus-5-5", {
      ...w,
      cache_creation: { ephemeral_1h_input_tokens: 1e6 },
    }).total,
    8,
  );
  assert.equal(
    messageCost("claude-haiku-5-5", { input_tokens: 1e5, output_tokens: 0 })
      .total,
    0.01,
  );
  assert.equal(
    messageCost("claude-haiku-5-5", { input_tokens: 100001, output_tokens: 0 })
      .usd.input,
    0.0500005,
  );
  assert.equal(
    messageCost("claude-opus-5-5", {
      input_tokens: 1e6,
      output_tokens: 0,
      speed: "fast",
    }).total,
    8,
  );
  assert.ok(
    Math.abs(
      messageCost("claude-opus-5-5", { input_tokens: 1e6, inference_geo: "us" })
        .total - 4.4,
    ) < 1e-12,
  );
  assert.equal(
    messageCost("claude-haiku-4-5", { input_tokens: 1e6, inference_geo: "us" })
      .total,
    1,
  );
});

test("deduplicates resumed sessions and repeated message lines", () => {
  const first = [
    assistant("m1", [{ type: "text", text: "x" }], { ...u, output_tokens: 3 }),
    assistant("m1", [use("t1", "Read", { file_path: "/a" })], u),
    result("t1", "file body"),
  ];
  // A resumed session copies history into a new file.
  const resumed = [
    ...first,
    assistant("m2", [], { input_tokens: 0, output_tokens: 0 }),
  ];
  const r = claudeReport([{ events: first }, { events: resumed }]);
  assert.equal(r.totals.messages, 2);
  assert.equal(r.totals.toolCalls, 1);
  assert.ok(Math.abs(r.costUsd.total - 0.348) < 1e-12);
  assert.equal(r.tools[0].name, "Read");
  assert.equal(r.tools[0].outputBytes, Buffer.byteLength("file body"));
});

test("output carries no paths, prompts, contents or MCP server names", () => {
  const events = [
    {
      ...base,
      type: "user",
      timestamp: "2026-12-01T09:00:00Z",
      message: { role: "user", content: "fix the billing bug" },
    },
    assistant(
      "m1",
      [
        use("t1", "Read", { file_path: "/Users/alice/secret-project/key.pem" }),
        use("t2", "mcp__acme-internal-jira__search", { q: "x" }),
      ],
      u,
    ),
    result("t1", "PRIVATE KEY"),
    result("t2", "TICKET-1"),
  ];
  const text = JSON.stringify(claudeReport([{ events }]));
  for (const secret of [
    "alice",
    "secret-project",
    "key.pem",
    "billing",
    "PRIVATE",
    "acme",
    "jira",
    "TICKET",
    "session-1",
  ])
    assert.equal(text.includes(secret), false, secret);
  assert.match(text, /mcp:[0-9a-f]{8}/);
});

test("skips synthetic errors, applies the time window and flags unknown models", () => {
  const events = [
    assistant(
      "e1",
      [{ type: "text", text: "Authentication error" }],
      { input_tokens: 0, output_tokens: 0 },
      {
        isApiErrorMessage: true,
        message: { id: "e1", model: "<synthetic>", content: [], usage: {} },
      },
    ),
    assistant("old", [], u, { timestamp: "2026-10-01T00:00:00Z" }),
    assistant("new", [], u),
    {
      ...assistant("x", [], u),
      message: { id: "x", model: "claude-future-9", content: [], usage: u },
    },
  ];
  const r = claudeReport([{ events }], { since: "2026-11-01" });
  assert.equal(r.totals.apiErrors, 1);
  assert.equal(r.totals.messages, 2);
  assert.equal(r.totals.unpricedMessages, 1);
  assert.ok(r.signals.some((s) => s.id === "unpriced"));
});

test("counts reads by range and edit, and attributes subagent cost", () => {
  const events = [
    assistant("m1", [use("r1", "Read", { file_path: "/a" })], u),
    assistant("m2", [use("r2", "Read", { file_path: "/a" })], u),
    assistant(
      "m3",
      [use("r3", "Read", { file_path: "/a", offset: 10, limit: 5 })],
      u,
    ),
    assistant("m4", [use("w1", "Edit", { file_path: "/a" })], u),
    assistant("m5", [use("r4", "Read", { file_path: "/a" })], u, {
      isSidechain: true,
    }),
  ];
  const r = claudeReport([{ events }]);
  assert.deepEqual(r.reads, { calls: 4, repeated: 1, afterEdit: 1 });
  assert.equal(r.subagents.messages, 1);
  assert.ok(Math.abs(r.subagents.costUsd - 0.348) < 1e-12);
});

test("signals cache rebuilds by cost share", () => {
  const events = [
    assistant("m1", [], {
      input_tokens: 0,
      cache_creation_input_tokens: 100000,
      output_tokens: 100,
    }),
  ];
  assert.ok(
    claudeReport([{ events }]).signals.some((s) => s.id === "cache-rebuild"),
  );
});

test("tolerates corrupt lines", () => {
  const { events, skipped } = parseJsonl('{"type":"user"}\n{broken\n\n42\n');
  assert.equal(events.length, 1);
  assert.equal(skipped, 2);
});

test("compacted streaming input gives the same report and keeps no content", async () => {
  const { compactEvent, readJsonlFile } =
    await import("../src/claude-report.js");
  const { writeFileSync, mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const png = {
    type: "image",
    source: { type: "base64", data: "A".repeat(5000) },
  };
  const events = [
    {
      ...base,
      type: "user",
      timestamp: "2026-12-01T09:00:00Z",
      message: { role: "user", content: "secret prompt" },
    },
    assistant(
      "m1",
      [
        { type: "text", text: "secret answer" },
        use("t1", "Write", { file_path: "/a", content: "SECRET FILE" }),
      ],
      u,
    ),
    result("t1", [png, { type: "text", text: "done" }]),
    {
      type: "system",
      subtype: "compact_boundary",
      sessionId: "session-1",
      timestamp: "2026-12-01T10:00:02Z",
    },
    { type: "system", subtype: "other", content: "noise" },
    {
      type: "cost-state",
      sessionId: "session-1",
      timestamp: "2026-12-01T10:00:03Z",
      totalCostUSD: 0.4,
    },
  ];
  const dir = mkdtempSync(join(tmpdir(), "nv-"));
  const file = join(dir, "s.jsonl");
  writeFileSync(
    file,
    events.map((e) => JSON.stringify(e)).join("\r\n") + "\r\n{broken\n",
  );
  const streamed = await readJsonlFile(file);
  assert.equal(streamed.skipped, 1);
  const text = JSON.stringify(streamed.events);
  for (const secret of [
    "secret prompt",
    "secret answer",
    "SECRET FILE",
    "AAAA",
    "noise",
  ])
    assert.equal(text.includes(secret), false, secret);
  assert.deepEqual(
    claudeReport([{ events: streamed.events }]),
    claudeReport([{ events }]),
  );
  assert.equal(compactEvent({ type: "progress" }), null);
});
