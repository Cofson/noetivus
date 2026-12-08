import test from "node:test";
import assert from "node:assert/strict";
import { analyzeTrace } from "../src/trace.js";
test("reports original event index after duplicates", () => {
  const e = (fingerprint) => ({ kind: "tool", fingerprint, tokens: 1 });
  assert.deepEqual(
    analyzeTrace(["a", "a", "b", "b"].map(e)).repeated.map((r) => r.index),
    [0, 2],
  );
});
