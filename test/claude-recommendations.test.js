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
