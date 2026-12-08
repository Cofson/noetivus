import { test } from "node:test";
import assert from "node:assert/strict";
import { evolve } from "../src/evolution.js";
test("generates bounded budget candidates", async () => {
  const r = await evolve({
    baseline: { id: "b", contextBudget: 100 },
    budgets: [50, 50, 200],
    tasks: [{ id: "t" }],
    execute: async (t, s) => ({ cost_micros: s.contextBudget, passed: true }),
    options: { minPairs: 1 },
  });
  assert.equal(r.length, 1);
  assert.equal(r[0].strategy.state, "validated");
});
