import { test } from "node:test";
import assert from "node:assert/strict";
import { advancedBenchmark } from "../src/advanced-benchmark.js";
import { tasks } from "../examples/advanced-tasks.js";
test("lexical selection and strict quality gate", async () => {
  const r = await advancedBenchmark(
    tasks.filter((t) => t.level === 2),
    {
      model: "mock",
      generate: async () => ({
        prompt_eval_count: 10,
        eval_count: 1,
        response: "wrong",
      }),
      verify: async (t, r) => r === t.expected,
    },
  );
  assert.equal(r.qualityGate, false);
  assert.equal(r.pairs.length, 4);
  assert.ok(r.pairs.every((p) => p.dropped.length > 0));
});
