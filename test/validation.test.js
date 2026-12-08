import { test } from "node:test";
import assert from "node:assert/strict";
import { validateRelease } from "../src/validation.js";
test("release gate fails closed", () => {
  assert.equal(validateRelease({ checks: { unit: true } }).ready, false);
  assert.equal(
    validateRelease({
      checks: {
        unit: true,
        integration: true,
        security: true,
        performance: true,
        "provider-fixtures": true,
      },
    }).ready,
    true,
  );
});
