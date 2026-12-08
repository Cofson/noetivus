import test from "node:test";
import assert from "node:assert/strict";
import { parseChunks } from "../src/ast-context.js";
import { chunkContext } from "../src/chunks.js";
test("AST retains transitive function dependencies", () => {
  const text =
    "function helper(){return 2;}\nexport function target(){return helper();}\nfunction noise(){return 3;}";
  const chunks = parseChunks(text);
  assert.ok(chunks);
  assert.equal(chunks.map((c) => c.text).join(""), text);
  const r = chunkContext("target", { items: [{ text, chunks }] });
  assert.match(r.items[0].text, /function helper/);
  assert.doesNotMatch(r.items[0].text, /function noise/);
});
test("unsupported and dynamic syntax stays whole", () => {
  assert.equal(parseChunks("const x=1; function f(){return x}"), null);
  assert.equal(parseChunks('function f(){return eval("1")}'), null);
  assert.equal(parseChunks("function {"), null);
});
