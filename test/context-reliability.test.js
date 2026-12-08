import test from "node:test";
import assert from "node:assert/strict";
import { dependencyContext } from "../src/dependency-context.js";
import { repositoryBenchmark } from "../src/repository-benchmark.js";
const items = [
  { id: "a", path: "a.js", text: "export function hash() {}", tokens: 10 },
  { id: "b", path: "b.js", text: "organization keys", tokens: 10 },
];
test("implicit query retains corpus", () =>
  assert.equal(
    dependencyContext("organization keys", items, 10).reason,
    "low-confidence",
  ));
test("absence query retains corpus even with known symbol", () =>
  assert.equal(
    dependencyContext("Is there hash?", items, 10).reason,
    "global-query",
  ));
test("evidence gate catches correct answer without evidence", async () => {
  const r = await repositoryBenchmark(
    [
      {
        id: "x",
        question: "hash",
        expected: "ok",
        context: items,
        budget: 10,
        evidenceIds: ["b"],
      },
    ],
    {
      model: "mock",
      generate: async () => ({
        response: "ok",
        prompt_eval_count: 10,
        eval_count: 1,
      }),
    },
  );
  assert.equal(r.qualityGate, false);
  assert.equal(r.missingEvidenceCount, 1);
  assert.equal(r.pairs[0].candidate.response, "ok");
});
