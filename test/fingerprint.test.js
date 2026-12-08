import { test } from "node:test";
import assert from "node:assert/strict";
import { fingerprint, drift } from "../src/fingerprint.js";
test("detects drift only with sufficient samples", () => {
  const r = {
    input_tokens: 10,
    output_tokens: 10,
    duration_ms: 10,
    success: true,
    verified: true,
  };
  const a = fingerprint(Array(20).fill(r));
  assert.equal(drift(a, fingerprint([r])).status, "insufficient");
  assert.equal(
    drift(a, fingerprint(Array(20).fill({ ...r, input_tokens: 40 }))).status,
    "drift",
  );
});
