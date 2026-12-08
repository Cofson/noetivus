import test from "node:test";
import assert from "node:assert/strict";
import { sessionCost, terminalUsage } from "../src/session-cost.js";
test("Claude cache buckets are disjoint", () => {
  const usage = terminalUsage({
    type: "result",
    usage: {
      input_tokens: 100,
      cache_read_input_tokens: 200,
      cache_creation_input_tokens: 50,
      output_tokens: 20,
    },
  });
  const result = sessionCost(usage, {
    input: 3,
    cachedRead: 0.3,
    cacheWrite: 3.75,
    output: 15,
  });
  assert.deepEqual(result.buckets, {
    input: 100,
    cachedRead: 200,
    cacheWrite: 50,
    output: 20,
  });
  assert.ok(Math.abs(result.estimatedUsd - 0.0008475) < 1e-12);
});
test("Codex cached input is included in total input", () => {
  assert.deepEqual(
    sessionCost(
      terminalUsage({
        type: "turn.completed",
        usage: {
          input_tokens: 100,
          cached_input_tokens: 80,
          output_tokens: 10,
        },
      }),
      { input: 2, cachedRead: 0.2, output: 8 },
    ).buckets,
    { input: 20, cachedRead: 80, cacheWrite: 0, output: 10 },
  );
});
test("missing pricing and impossible usage fail closed", () => {
  assert.throws(
    () => sessionCost({ input: 1, cachedRead: 2, output: 0 }, {}),
    /Invalid usage/,
  );
  assert.throws(() => sessionCost({ input: 1, output: 0 }, {}), /rate/);
});
