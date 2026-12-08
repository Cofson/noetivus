import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseStrategy } from "../src/policy.js";
test("opt-in and rollback", () => {
  const baseline = { id: "b" },
    candidate = { id: "c", state: "canary" };
  assert.equal(
    chooseStrategy({ runId: "x", baseline, candidate, canaryPercent: 100 }),
    baseline,
  );
  assert.equal(
    chooseStrategy({
      runId: "x",
      baseline,
      candidate,
      canaryPercent: 100,
      enabled: true,
    }),
    candidate,
  );
});
