import test from "node:test";
import assert from "node:assert/strict";
import {
  independentManifest,
  compareRecovery,
} from "../src/independent-validation.js";
const t = {
  id: "a",
  question: "q",
  context: [],
  budget: 0,
  cases: [{ args: [], expected: 1 }],
  repository: "https://github.com/a/b",
  commit: "a".repeat(40),
  sourceIssue: "issue 1",
  task_type: "coding",
};
test("reject shared repository even across commits", () =>
  assert.throws(
    () =>
      independentManifest(
        [t],
        [{ ...t, question: "other", commit: "b".repeat(40) }],
      ),
    /Repository overlap/,
  ));
test("separate repository manifest", () =>
  assert.equal(
    independentManifest(
      [t],
      [{ ...t, question: "other", repository: "https://github.com/c/d" }],
    ).holdout.length,
    1,
  ));
test("no recommendation cannot pass learning gate", () => {
  const report = {
    pairs: [
      { id: "a", repeat: 0, candidate: { modelVersion: "v", verified: true } },
    ],
    candidate: { tokens: 100, passed: 1 },
    missingEvidenceCount: 0,
  };
  assert.equal(
    compareRecovery(report, { ...report, candidate: { tokens: 50, passed: 1 } })
      .gate,
    false,
  );
});
