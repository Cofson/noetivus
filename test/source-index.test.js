import test from "node:test";
import assert from "node:assert/strict";
import { indexSource } from "../src/source-index.js";
test("preserves source and defaults to required", () => {
  const s = "abc def";
  const c = indexSource(s, [
    { start: 0, end: 3, symbols: ["a"], dependencies: [] },
  ]);
  assert.equal(c.map((x) => x.text).join(""), s);
  assert.equal(c[0].required, true);
  assert.equal(indexSource(s, [{ start: 4, end: 2 }]), null);
});
