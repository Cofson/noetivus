import { test } from "node:test";
import assert from "node:assert/strict";
import { readiness } from "../src/health.js";
test("readiness fails closed", () =>
  assert.equal(
    readiness({
      prepare() {
        throw Error("offline");
      },
    }).ready,
    false,
  ));
