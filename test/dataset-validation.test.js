import test from "node:test";
import assert from "node:assert/strict";
import { validateDataset } from "../src/dataset-validation.js";
const task = {
  id: "a",
  question: "q",
  context: [],
  budget: 0,
  cases: [{ args: [1], expected: 2 }],
};
test("valid dataset", () => assert.equal(validateDataset([task]).length, 1));
test("reject conflicting cases", () =>
  assert.throws(
    () =>
      validateDataset([
        { ...task, cases: [...task.cases, { args: [1], expected: 3 }] },
      ]),
    /Conflicting/,
  ));
test("reject missing evidence", () =>
  assert.throws(
    () => validateDataset([{ ...task, evidenceIds: ["missing"] }]),
    /Missing evidence/,
  ));
