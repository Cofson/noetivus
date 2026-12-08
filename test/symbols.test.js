import test from "node:test";
import assert from "node:assert/strict";
import { dependencyContext } from "../src/dependency-context.js";
const items = [
  {
    id: "a",
    path: "a.js",
    text: "export function calculateInvoice() {}",
    tokens: 10,
    dependencies: ["b"],
  },
  { id: "b", path: "b.js", text: "export const taxRate = 2;", tokens: 10 },
  {
    id: "c",
    path: "c.js",
    text: "calculateInvoice is mentioned here",
    tokens: 10,
  },
];
test("symbol selects declaration and dependency", () => {
  const r = dependencyContext("What does calculateInvoice return?", items, 20);
  assert.deepEqual(r.dropped, ["c"]);
  assert.equal(r.reason, "symbol");
});
test("unknown symbol retains conservative fallback", () =>
  assert.equal(dependencyContext("unknownSymbol", items, 20).fallback, true));
test("multiple symbols retain both declarations", () =>
  assert.equal(
    dependencyContext("calculateInvoice and taxRate", items, 20).items.length,
    2,
  ));
test("ambiguous declaration preserves both files", () =>
  assert.equal(
    dependencyContext(
      "calculateInvoice",
      [
        ...items,
        {
          id: "d",
          path: "d.js",
          text: "export function calculateInvoice() {}",
          tokens: 10,
        },
      ],
      30,
    ).items.length,
    3,
  ));
