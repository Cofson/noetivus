import test from "node:test";
import assert from "node:assert/strict";
import { dependencyContext } from "../src/dependency-context.js";
const files = [
  {
    id: "entry",
    text: "export function invoice() {}",
    tokens: 10,
    dependencies: ["helper"],
  },
  { id: "helper", text: "multiply", tokens: 10 },
  { id: "noise", text: "deployment", tokens: 10 },
];
test("keeps transitive dependencies", () =>
  assert.deepEqual(dependencyContext("invoice", files, 20).dropped, ["noise"]));
test("falls back if closure exceeds budget", () =>
  assert.equal(dependencyContext("invoice", files, 10).fallback, true));
test("falls back for missing dependency", () =>
  assert.equal(dependencyContext("invoice", [files[0]], 20).fallback, true));
test("falls back without relevance", () =>
  assert.equal(dependencyContext("unknown", files, 20).fallback, true));
