import test from "node:test";
import assert from "node:assert/strict";
import { validationManifest } from "../src/validation-manifest.js";
test("rejects renamed duplicate", () =>
  assert.throws(
    () =>
      validationManifest(
        [{ id: "a", question: "q" }],
        [{ id: "b", question: "q" }],
      ),
    /overlapping/,
  ));
