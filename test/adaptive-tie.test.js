import test from "node:test";
import assert from "node:assert/strict";
import { adaptiveCycle } from "../src/adaptive.js";
test("training tie does not consume holdout", async () => {
  let calls = 0;
  const r = await adaptiveCycle({
    training: [{ id: "a", question: "a" }],
    holdout: [{ id: "b", question: "b" }],
    strategies: [{ id: "file" }, { id: "chunk" }],
    evaluate: async () => {
      calls++;
      return { qualityGate: true, regressions: 0, tokenReduction: 0.5 };
    },
  });
  assert.equal(r.reason, "training-tie");
  assert.equal(r.selected, null);
  assert.equal(calls, 2);
});
