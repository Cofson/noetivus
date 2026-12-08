import test from "node:test";
import assert from "node:assert/strict";
import { repositoryBenchmark } from "../src/repository-benchmark.js";
test("measures dependency selection and quality", async () => {
  const r = await repositoryBenchmark(
    [
      {
        id: "x",
        question: "invoice",
        expected: "6",
        budget: 20,
        context: [
          {
            id: "a",
            path: "a.js",
            text: "export function invoice() {}",
            tokens: 10,
            dependencies: ["b"],
          },
          { id: "b", path: "b.js", text: "helper", tokens: 10 },
          { id: "c", path: "c.js", text: "noise", tokens: 10 },
        ],
      },
    ],
    {
      model: "mock",
      generate: async ({ prompt }) => ({
        prompt_eval_count: prompt.includes("noise") ? 30 : 20,
        eval_count: 1,
        response: "6",
      }),
    },
  );
  assert.equal(r.qualityGate, true);
  assert.deepEqual(r.pairs[0].dropped, ["c"]);
  assert.ok(r.tokenReduction > 0);
});
