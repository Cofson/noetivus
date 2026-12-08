import { test } from "node:test";
import assert from "node:assert/strict";
import { codingBenchmark } from "../src/coding-benchmark.js";
test("runs actual context selector and flags per-task regressions", async () => {
  const r = await codingBenchmark(
    [
      {
        id: "x",
        question: "Return output",
        expected: "2",
        budget: 2,
        context: [
          {
            id: "required",
            text: "1+1",
            tokens: 2,
            priority: 1,
            required: true,
          },
          { id: "noise", text: "unrelated", tokens: 4, priority: 0 },
        ],
      },
    ],
    {
      model: "mock",
      generate: async ({ prompt }) => ({
        prompt_eval_count: prompt.includes("unrelated") ? 10 : 5,
        eval_count: 1,
        response: prompt.includes("unrelated") ? "2" : "3",
      }),
    },
  );
  assert.equal(r.regressions, 1);
  assert.equal(r.qualityGate, false);
  assert.equal(r.optimizerModelTokens, 0);
  assert.deepEqual(r.pairs[0].dropped, ["noise"]);
});
