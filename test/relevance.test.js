import test from "node:test";
import assert from "node:assert/strict";
import { rankContext } from "../src/relevance.js";
test("ranks relevant text without oracle labels", () => {
  const rows = rankContext("Calculate invoice total", [
    { id: "a", text: "invoice total calculation", tokens: 10, priority: -1 },
    { id: "b", text: "deployment server", tokens: 10, priority: 999 },
  ]);
  assert.ok(rows[0].priority > rows[1].priority);
});
test("preserves explicit required context", () =>
  assert.equal(
    rankContext("invoice", [
      { text: "security constraints", required: true },
    ])[0].required,
    true,
  ));
