import test from "node:test";
import assert from "node:assert/strict";
import { repeatedBenchmark } from "../src/repeated-benchmark.js";
const tasks = [
  {
    id: "a",
    question: "a.js",
    expected: "ok",
    budget: 10,
    context: [
      { id: "a", path: "a.js", text: "answer", tokens: 10 },
      { id: "b", path: "b.js", text: "noise", tokens: 10 },
    ],
  },
];
test("warmup excluded and execution order alternates", async () => {
  const calls = [];
  const r = await repeatedBenchmark(tasks, {
    model: "mock",
    repeats: 2,
    generate: async ({ prompt }) => {
      calls.push(prompt);
      return {
        response: "ok",
        prompt_eval_count: prompt.includes("noise") ? 20 : 10,
        eval_count: 1,
      };
    },
  });
  assert.equal(calls.length, 5);
  assert.equal(calls[0], "Reply only OK.");
  assert.equal(calls[1].includes("noise"), true);
  assert.equal(calls[3].includes("noise"), false);
  assert.equal(r.baselineTokens, 42);
  assert.equal(r.candidateTokens, 22);
  assert.equal(r.qualityGate, true);
});
test("rejects invalid repeat count", async () =>
  assert.rejects(
    repeatedBenchmark(tasks, { model: "mock", repeats: 0 }),
    /Invalid/,
  ));
