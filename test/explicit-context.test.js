import test from "node:test";
import assert from "node:assert/strict";
import { dependencyContext } from "../src/dependency-context.js";
const files = [
  {
    id: "a",
    path: "src/a.js",
    text: "invoice total",
    tokens: 10,
    dependencies: ["b"],
  },
  { id: "b", path: "src/b.js", text: "helper", tokens: 10 },
  { id: "c", path: "src/c.js", text: "invoice total", tokens: 10 },
];
test("explicit file overrides incidental matches", () => {
  const r = dependencyContext("In a.js, invoice total?", files, 20);
  assert.deepEqual(r.dropped, ["c"]);
  assert.equal(r.reason, "explicit-file");
});
test("required files cannot be dropped", () =>
  assert.equal(
    dependencyContext(
      "In a.js, invoice total?",
      files.map((i) => ({ ...i, required: i.id === "c" })),
      20,
    ).reason,
    "budget-exceeded",
  ));
test("missing dependency diagnostic", () =>
  assert.equal(
    dependencyContext("a.js", [files[0]], 20).reason,
    "missing-dependency",
  ));
test("multiple named files are retained", () =>
  assert.equal(
    dependencyContext("a.js and c.js", files, 30).dropped.length,
    0,
  ));
