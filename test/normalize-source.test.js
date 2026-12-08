import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSource } from "../src/verified-execution.js";
test("unwraps a single complete JavaScript fence", () => {
  assert.equal(
    normalizeSource("```js\nfunction solution(){return 1}\n```"),
    "function solution(){return 1}",
  );
  assert.equal(
    normalizeSource("function solution(){}"),
    "function solution(){}",
  );
  assert.equal(normalizeSource(null), null);
  assert.equal(normalizeSource("intro\n```js\nx\n```"), "intro\n```js\nx\n```");
});
