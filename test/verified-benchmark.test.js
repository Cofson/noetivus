import test from "node:test";
import assert from "node:assert/strict";
import { verifiedBenchmark } from "../src/verified-benchmark.js";
import { verifiedExecution } from "../src/verified-execution.js";
test("verification failure counts against quality even when tokens improve", async () => {
  const r = await verifiedBenchmark([{ id: "a" }], {
    execute: async (t, { enabled }) => ({
      tokens: enabled ? 5 : 10,
      verified: !enabled,
      strategy: enabled ? "chunk" : "baseline",
    }),
  });
  assert.equal(r.regressions, 1);
  assert.equal(r.qualityGate, false);
  assert.equal(r.candidate.tokensPerVerifiedSuccess, null);
});
test("execution requires external verification", async () => {
  const r = await verifiedExecution(
    {
      question: "q",
      context: [],
      budget: 0,
      cases: [{ args: [], expected: 1 }],
    },
    {
      execute: async () => ({
        strategy: "baseline",
        response: {
          response: "function solution(){return 1}",
          prompt_eval_count: 10,
          eval_count: 5,
        },
      }),
      verify: async () => ({ verified: false }),
    },
  );
  assert.equal(r.verified, false);
  assert.equal(r.tokens, 15);
});
