import test from "node:test";
import assert from "node:assert/strict";
import { diagnoseAnswer, validateAnswer } from "../src/answer-validation.js";
test("diagnostics preserve validation decisions", () => {
  for (const [a, e, t, c] of [
    ["no", "no", "yes-no", "exact-match"],
    ["No.", "no", "yes-no", "normalized-match"],
    ["yes", "no", "yes-no", "answer-mismatch"],
    ["", "no", "yes-no", "missing-answer"],
    ["{", "{}", "json", "invalid-json"],
    ["[]", "{}", "json", "answer-mismatch"],
  ]) {
    const result = diagnoseAnswer(a, e, t);
    assert.equal(result.category, c);
    assert.equal(result.passed, validateAnswer(a, e, t));
  }
});
