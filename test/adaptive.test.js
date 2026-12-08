import test from "node:test";
import assert from "node:assert/strict";
import { adaptiveCycle } from "../src/adaptive.js";
test("holdout rejects regression", async () => {
  const r = await adaptiveCycle({
    training: [{ id: "a", question: "training question" }],
    holdout: [{ id: "b", question: "independent holdout question" }],
    strategies: [{ id: "s" }],
    evaluate: async (t) => ({
      qualityGate: t[0].id === "a",
      regressions: t[0].id === "a" ? 0 : 1,
      tokenReduction: 0.5,
    }),
  });
  assert.equal(r.selected, null);
});
