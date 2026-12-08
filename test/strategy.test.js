import { test } from "node:test";
import assert from "node:assert/strict";
import { transition } from "../src/strategy.js";
test("promotion requires evidence", () => {
  assert.throws(() => transition({ state: "draft" }, "validated"));
  const v = transition({ state: "draft" }, "validated", { eligible: true });
  assert.throws(() => transition(transition(v, "canary"), "active"));
});
