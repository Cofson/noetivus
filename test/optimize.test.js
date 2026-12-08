import { test } from "node:test";
import assert from "node:assert/strict";
import { optimizeExecution } from "../src/optimize.js";
test("opt-in candidate changes budget", () => {
  const baseline = { id: "b", contextBudget: 10 },
    candidate = { id: "c", state: "active", contextBudget: 5 },
    items = [{ id: "x", tokens: 8, priority: 1 }];
  assert.equal(optimizeExecution({ items, baseline, candidate }).used, 8);
  assert.equal(
    optimizeExecution({ items, baseline, candidate, enabled: true }).used,
    0,
  );
});
