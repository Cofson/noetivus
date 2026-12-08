import test from "node:test";
import assert from "node:assert/strict";
import { adaptiveRetry } from "../src/adaptive-retry.js";
test("final recovery replays original baseline settings", async () => {
  const calls = [];
  const execute = async (t, o) => {
    calls.push([t, o]);
    return {
      modelVersion: "v",
      tokens: 10,
      inputTokens: 5,
      outputTokens: 5,
      durationMs: 1,
      verified: !o.enabled,
      verification: { reason: "syntax-error" },
    };
  };
  const r = await adaptiveRetry(
    { question: "original", context: [] },
    { execute, enabled: true, maxAttempts: 3 },
  );
  assert.equal(calls[1][1].enabled, true);
  assert.equal(calls[2][0].question, "original");
  assert.equal(calls[2][1].enabled, false);
  assert.deepEqual(
    calls[2][1].generationOptions,
    calls[0][1].generationOptions,
  );
  assert.equal(r.verified, true);
  assert.equal(r.tokens, 30);
});
