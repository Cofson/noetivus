import test from "node:test";
import assert from "node:assert/strict";
import { recommendModel } from "../src/model-routing.js";
const p = {
  version: "v",
  taskType: "coding",
  arm: "candidate",
  distinctTasks: 20,
  runs: 20,
  passed: 20,
  tokens: 200,
  inputTokens: 100,
  outputTokens: 100,
};
const cfg = {
  taskType: "coding",
  models: [{ model: "m", version: "v", inputPrice: 1, outputPrice: 2 }],
};
test("insufficient evidence abstains", () =>
  assert.equal(
    recommendModel([{ ...p, distinctTasks: 2 }], cfg).recommended,
    null,
  ));
test("cost includes both token types", () =>
  assert.ok(
    Math.abs(
      recommendModel([p], cfg).recommended.estimatedCostPerSuccess - 0.000015,
    ) < 1e-12,
  ));
test("wrong version abstains", () =>
  assert.equal(
    recommendModel([{ ...p, version: "other" }], cfg).recommended,
    null,
  ));
