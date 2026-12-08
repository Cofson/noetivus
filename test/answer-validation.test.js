import test from "node:test";
import assert from "node:assert/strict";
import { validateAnswer } from "../src/answer-validation.js";
import { capabilityProfiles } from "../src/capability-profile.js";
test("exact remains strict", () =>
  assert.equal(validateAnswer("POST,SHA256", "POST,sha256"), false));
test("explicit algorithm type permits aliases only", () => {
  assert.equal(
    validateAnswer("POST,SHA-256", "POST,sha256", "algorithm-list"),
    true,
  );
  assert.equal(
    validateAnswer("GET,SHA256", "POST,sha256", "algorithm-list"),
    false,
  );
});
test("json type accepts wrapped null not string null", () => {
  assert.equal(validateAnswer("`null`", "null", "json"), true);
  assert.equal(validateAnswer('"null"', "null", "json"), false);
});
test("capability counts distinct tasks separately from repeats", () => {
  const run = {
    modelVersion: "v",
    tokens: 10,
    verified: false,
    verification: { reason: "syntax-error" },
  };
  const p = { id: "a", baseline: run, candidate: run };
  const result = capabilityProfiles([{ id: "a", task_type: "coding" }], {
    pairs: [p, p],
  });
  assert.equal(result[0].distinctTasks, 1);
  assert.equal(result[0].runs, 2);
  assert.equal(result[0].failures["syntax-error"], 2);
  assert.equal(result[0].tokensPerSuccess, null);
});
