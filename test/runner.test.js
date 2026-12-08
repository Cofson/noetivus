import { test } from "node:test";
import assert from "node:assert/strict";
import { runBenchmark } from "../src/runner.js";
test("runs both strategies on each task", async () => {
  const r = await runBenchmark([{ id: "a" }], {
    baseline: 10,
    candidate: 5,
    execute: async (t, c) => ({ cost_micros: c, passed: true }),
    options: { minPairs: 1 },
  });
  assert.equal(r.result.eligible, true);
});
