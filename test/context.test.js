import { test } from "node:test";
import assert from "node:assert/strict";
import { selectContext } from "../src/context.js";
test("preserves required context", () => {
  const items = [
    { id: "a", tokens: 4, priority: 0, required: true },
    { id: "b", tokens: 5, priority: 10 },
  ];
  assert.deepEqual(selectContext(items, 4).dropped, ["b"]);
  assert.throws(() => selectContext(items, 3));
});
