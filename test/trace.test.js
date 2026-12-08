import test from "node:test";
import assert from "node:assert/strict";
import { analyzeTrace } from "../src/trace.js";
test("flags repeated fingerprints without blocking", () =>
  assert.equal(
    analyzeTrace([
      { kind: "tool", fingerprint: "x", tokens: 3 },
      { kind: "tool", fingerprint: "x", tokens: 4 },
    ]).repeatedTokens,
    4,
  ));
