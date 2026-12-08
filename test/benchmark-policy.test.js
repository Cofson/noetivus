import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluatePairs } from "../src/benchmark.js";
test("rejects invalid policy", () => {
  for (const options of [
    { minPairs: 0 },
    { minPairs: 1.5 },
    { maxQualityLoss: NaN },
    { maxQualityLoss: 2 },
  ])
    assert.throws(() => evaluatePairs([], options), /Invalid benchmark policy/);
});
