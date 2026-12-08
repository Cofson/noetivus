import test from "node:test";
import assert from "node:assert/strict";
import { adaptiveRetry } from "../src/adaptive-retry.js";
test("initial skip fails closed", async () => {
  await assert.rejects(
    adaptiveRetry(
      { question: "x" },
      { execute: async () => ({ skipped: true }) },
    ),
    /Initial execution/,
  );
});
test("actual retry spend stops further attempts", async () => {
  let calls = 0;
  const execute = async () => {
    calls++;
    return {
      tokens: 1000,
      inputTokens: 500,
      outputTokens: 500,
      durationMs: 1,
      modelVersion: "v",
      verified: false,
      verification: { reason: "syntax-error" },
    };
  };
  const r = await adaptiveRetry(
    { question: "x", context: [] },
    { execute, maxAttempts: 4, retryTokenBudget: 1000 },
  );
  assert.equal(calls, 2);
  assert.equal(r.stopReason, "retry-budget-spent");
  assert.equal(r.tokens, 2000);
});
