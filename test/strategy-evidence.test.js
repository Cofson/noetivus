import test from "node:test";
import assert from "node:assert/strict";
import { chooseValidatedStrategy } from "../src/strategy-evidence.js";
const good = {
  id: "dependency",
  qualityGate: true,
  regressions: 0,
  tokenReduction: 0.2,
};
test("requires independent holdout evidence", () => {
  assert.equal(chooseValidatedStrategy([good], []), null);
  assert.equal(chooseValidatedStrategy([good], [good]), "dependency");
});
test("rejects regression", () =>
  assert.equal(
    chooseValidatedStrategy([good], [{ ...good, regressions: 1 }]),
    null,
  ));
