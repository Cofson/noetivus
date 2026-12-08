import test from "node:test";
import assert from "node:assert/strict";
import { openRecoveryMemory } from "../src/recovery-memory.js";
import { adaptiveRetry } from "../src/adaptive-retry.js";
test("records aggregate recovery evidence", () => {
  const m = openRecoveryMemory(":memory:");
  try {
    const attempts = [
      { failureCategory: "output-mismatch" },
      {
        modelVersion: "v",
        recoveryStage: "repair",
        verified: true,
        tokens: 20,
      },
    ];
    m.record("model", {
      pairs: [{ baseline: { attempts: [] }, candidate: { attempts } }],
    });
    assert.equal(m.summary()[0].successes, 1);
    assert.equal(m.summary()[0].tokens, 20);
  } finally {
    m.close();
  }
});
test("skipped expansion does not charge tokens", async () => {
  const r = await adaptiveRetry(
    { question: "q" },
    {
      enabled: true,
      maxAttempts: 4,
      execute: async (t, o) =>
        o.recoveryStage === "expand"
          ? { skipped: true, modelVersion: "v" }
          : {
              modelVersion: "v",
              promptHash: "h",
              tokens: 10,
              inputTokens: 8,
              outputTokens: 2,
              durationMs: 1,
              verified: o.recoveryStage === "full",
              verification: {
                results: [
                  {
                    passed: o.recoveryStage === "full",
                    cleanup: true,
                    reason: "output-mismatch",
                  },
                ],
              },
            },
    },
  );
  assert.deepEqual(r.skippedStages, ["expand"]);
  assert.equal(r.tokens, 30);
  assert.equal(r.verified, true);
});
