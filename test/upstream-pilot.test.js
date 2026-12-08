import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { independentManifest } from "../src/independent-validation.js";
test("upstream pilot separates repositories", () => {
  const read = (p) =>
    JSON.parse(
      readFileSync(new URL("../examples/" + p, import.meta.url), "utf8"),
    );
  const m = independentManifest(
    read("upstream-training.json"),
    read("upstream-holdout.json"),
  );
  assert.equal(m.training.length, 3);
  assert.equal(m.holdout.length, 2);
});
