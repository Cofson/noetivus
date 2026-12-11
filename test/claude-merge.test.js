import { test } from "node:test";
import assert from "node:assert/strict";
import { claudeReport } from "../src/claude-report.js";
import { mergeReports } from "../src/claude-merge.js";
import { compareReports } from "../src/claude-compare.js";

const at = (min) => new Date(Date.UTC(2026, 11, 1, 10, min)).toISOString();
const msg = (id, session, usage, min = 0, model = "claude-opus-5-5") => ({
  type: "assistant",
  sessionId: session,
  timestamp: at(min),
  message: {
    id,
    model,
    content: [{ type: "tool_use", id: "t" + id, name: "Bash", input: {} }],
    usage,
  },
});
const u = {
  input_tokens: 100,
  cache_read_input_tokens: 50000,
  output_tokens: 1000,
};
const cs = (session, usd) => ({
  type: "cost-state",
  sessionId: session,
  timestamp: at(50),
  totalCostUSD: usd,
});

test("merges members exactly and keeps per-member cost checks", () => {
  const a = claudeReport([{ events: [msg("a1", "sa", u), cs("sa", 0.03)] }]);
  const b = claudeReport([
    {
      events: [
        msg("b1", "sb", u),
        msg("b2", "sb", u, 1, "claude-sonnet-5-5"),
        cs("sb", 0.05),
      ],
    },
  ]);
  const t = mergeReports([a, b], ["dev-a", "dev-b"]);
  assert.equal(t.kind, "noetivus-claude-report");
  assert.equal(t.team.members, 2);
  assert.equal(t.totals.messages, 3);
  assert.equal(t.totals.sessions, 2);
  assert.ok(
    Math.abs(t.costUsd.total - (a.costUsd.total + b.costUsd.total)) < 1e-12,
  );
  assert.equal(t.tokens.cachedRead, 150000);
  assert.deepEqual(
    t.models.map((m) => [m.model, m.messages]),
    [
      ["claude-opus-5-5", 2],
      ["claude-sonnet-5-5", 1],
    ],
  );
  assert.equal(t.tools.find((x) => x.name === "Bash").calls, 3);
  assert.deepEqual(
    t.members.map((m) => m.member),
    ["dev-a", "dev-b"],
  );
  // Opposite gaps must not be averaged away: one check per member.
  assert.ok(t.members.every((m) => Number.isFinite(m.costCheckPct)));
  assert.ok(Array.isArray(t.recommendations));
  assert.equal(t.analysis.promptTokens.approximate, true);
  // A team report can be compared like any report.
  assert.match(compareReports(t, t).verdict, /No meaningful change/);
});

test("nulls fields that only some members' reports have", () => {
  const a = claudeReport([{ events: [msg("a1", "sa", u)] }]);
  const b = claudeReport([{ events: [msg("b1", "sb", u)] }]);
  delete a.analysis.cacheRebuilds.netIfCompactUsd; // an older report
  const t = mergeReports([a, b]);
  assert.equal(t.analysis.cacheRebuilds.netIfCompactUsd, null);
  assert.equal(
    t.analysis.cacheRebuilds.count,
    a.analysis.cacheRebuilds.count + b.analysis.cacheRebuilds.count,
  );
});

test("warns when members used different versions or periods", () => {
  const a = claudeReport([{ events: [msg("a1", "sa", u)] }], {
    since: "2026-11-01",
  });
  const b = { ...claudeReport([{ events: [msg("b1", "sb", u)] }]), version: 2 };
  const t = mergeReports([a, b]);
  assert.ok(t.warnings.some((w) => /different report versions/.test(w)));
  assert.ok(t.warnings.some((w) => /different periods/.test(w)));
  assert.throws(() => mergeReports([{}]), /not a claude-report/);
  assert.throws(() => mergeReports([]), /No reports/);
});
