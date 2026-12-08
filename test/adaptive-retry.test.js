import test from "node:test";
import assert from "node:assert/strict";
import { adaptiveRetry } from "../src/adaptive-retry.js";
const result = (o, verified = false, reason = "output-mismatch") => ({
  modelVersion: "v",
  tokens: 10,
  inputTokens: 8,
  outputTokens: 2,
  durationMs: 1,
  verified,
  strategy: o.enabled ? "chunk" : "baseline",
  fallback: !o.enabled,
  contextReduced: o.enabled,
  verification: { results: [{ passed: verified, reason, cleanup: true }] },
});
test("repair retains optimization and charges all attempts", async () => {
  const stages = [];
  const r = await adaptiveRetry(
    { question: "q" },
    {
      enabled: true,
      execute: async (t, o) => {
        stages.push(o.recoveryStage);
        assert.equal(o.enabled, true);
        return result(o, stages.length === 2);
      },
    },
  );
  assert.deepEqual(stages, ["initial", "repair"]);
  assert.equal(r.tokens, 20);
  assert.equal(r.verified, true);
  assert.equal(r.fullContextRetry, false);
});
test("progressive recovery reaches full context only last", async () => {
  const modes = [];
  const r = await adaptiveRetry(
    { question: "q" },
    {
      enabled: true,
      maxAttempts: 4,
      execute: async (t, o) => {
        modes.push([o.recoveryStage, o.enabled]);
        return result(o);
      },
    },
  );
  assert.deepEqual(modes, [
    ["initial", true],
    ["repair", true],
    ["expand", true],
    ["full", false],
  ]);
  assert.equal(r.tokens, 40);
});
test("budget prevents retry", async () => {
  const r = await adaptiveRetry(
    { question: "q" },
    { retryTokenBudget: 0, execute: async (t, o) => result(o) },
  );
  assert.equal(r.attempts.length, 1);
  assert.equal(r.stopReason, "retry-budget-estimate");
});
test("infrastructure failure does not retry", async () => {
  const r = await adaptiveRetry(
    { question: "q" },
    { execute: async (t, o) => result(o, false, "execution-error") },
  );
  assert.equal(r.attempts.length, 1);
});
