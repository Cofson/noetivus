import test from "node:test";
import assert from "node:assert/strict";
import { adaptiveRetry } from "../src/adaptive-retry.js";
import { verifiedExecution } from "../src/verified-execution.js";

test("public contract is supplied equally without exposing expected values", async () => {
  for (const enabled of [false, true]) {
    await verifiedExecution(
      {
        question: "q",
        contract: "solution(price, tier)",
        context: [],
        cases: [{ args: [100, "gold"], expected: 75 }],
      },
      {
        enabled,
        execute: async (o) => {
          assert.match(o.question, /Public interface: solution\(price, tier\)/);
          assert.ok(!o.question.includes("75"));
          return {
            response: {
              response: "function solution(){}",
              prompt_eval_count: 10,
              eval_count: 2,
            },
          };
        },
        verify: async () => ({ verified: true }),
      },
    );
  }
});
test("opt-in mismatch recovery skips repeated reduced-context repair", async () => {
  const stages = [];
  const r = await adaptiveRetry(
    { question: "q", context: [] },
    {
      enabled: true,
      maxAttempts: 4,
      mismatchRecovery: "full",
      execute: async (t, o) => {
        stages.push(o.recoveryStage);
        return {
          modelVersion: "v",
          tokens: 10,
          inputTokens: 8,
          outputTokens: 2,
          durationMs: 1,
          verified: o.recoveryStage === "full",
          strategy: o.enabled ? "file" : "baseline",
          verification: {
            results: [
              {
                passed: o.recoveryStage === "full",
                cleanup: true,
                reason: "output-mismatch",
              },
            ],
          },
        };
      },
    },
  );
  assert.deepEqual(stages, ["initial", "full"]);
  assert.equal(r.tokens, 20);
  assert.equal(r.verified, true);
});
