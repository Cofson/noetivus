import { test } from "node:test";
import assert from "node:assert/strict";
import { measure } from "../src/live-benchmark.js";
test("counts tokens and exact match independently", async () => {
  const r = await measure(
    [{ id: "a", baseline: "long", candidate: "short", expected: "yes" }],
    {
      model: "mock",
      generate: async ({ prompt }) => ({
        prompt_eval_count: prompt === "long" ? 10 : 5,
        eval_count: 1,
        response: prompt === "long" ? "yes" : "no",
      }),
    },
  );
  assert.equal(r.baselineTokens, 11);
  assert.equal(r.candidateTokens, 6);
  assert.equal(r.candidatePassed, 0);
  assert.equal(r.qualityPreserved, false);
  assert.equal(r.tokenSavingsWithQuality, false);
});
