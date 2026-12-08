import { test } from "node:test";
import assert from "node:assert/strict";
import { learningCycle } from "../src/learning.js";
test("only eligible candidates advance", async () => {
  const r = await learningCycle({
    tasks: [{ id: "a" }],
    baseline: { cost: 10 },
    candidates: [{ state: "draft", cost: 5 }],
    execute: async (t, s) => ({ cost_micros: s.cost, passed: true }),
    options: { minPairs: 1 },
  });
  assert.equal(r[0].strategy.state, "validated");
});
