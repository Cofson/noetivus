import { test } from "node:test";
import assert from "node:assert/strict";
import { createRateLimiter, securityHeaders } from "../src/security.js";
test("rate limits reset and headers deny framing", () => {
  let now = 0;
  const allow = createRateLimiter({ limit: 1, windowMs: 10, clock: () => now });
  assert.equal(allow("a"), true);
  assert.equal(allow("a"), false);
  now = 10;
  assert.equal(allow("a"), true);
  assert.equal(securityHeaders()["x-frame-options"], "DENY");
});
