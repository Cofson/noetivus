import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluatePairs } from "../src/benchmark.js";
test("quality gate rejects cheaper failures", () => {
  const p = {
    id: "1",
    baseline: { cost_micros: 100, passed: true },
    candidate: { cost_micros: 20, passed: false },
  };
  assert.equal(evaluatePairs([p], { minPairs: 1 }).eligible, false);
  assert.equal(
    evaluatePairs([{ ...p, candidate: { cost_micros: 20, passed: true } }], {
      minPairs: 1,
    }).eligible,
    true,
  );
});
