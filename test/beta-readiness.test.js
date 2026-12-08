import test from "node:test";
import assert from "node:assert/strict";
import { betaReadiness } from "../src/beta-readiness.js";
test("missing evidence blocks readiness", () => {
  assert.equal(betaReadiness({ ci: true }).ready, false);
  assert.equal(betaReadiness({}).missing.length, 6);
});
