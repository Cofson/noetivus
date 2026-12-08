import { test } from "node:test";
import assert from "node:assert/strict";
import { transition } from "../src/strategy.js";
test("rejects inherited state", () =>
  assert.throws(
    () => transition({ state: "constructor" }, "active"),
    /Invalid transition/,
  ));
