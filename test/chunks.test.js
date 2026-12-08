import test from "node:test";
import assert from "node:assert/strict";
import { chunkContext } from "../src/chunks.js";
const chunks = [
  {
    id: "helper",
    text: "const helper=2;\n",
    symbols: ["helper"],
    dependencies: [],
  },
  {
    id: "target",
    text: "export function target(){return helper;}\n",
    symbols: ["target"],
    dependencies: ["helper"],
  },
  {
    id: "noise",
    text: "export function noise(){return 99;}\n",
    symbols: ["noise"],
    dependencies: [],
  },
];
const item = { id: "a", text: chunks.map((c) => c.text).join(""), chunks };
test("retains transitive dependencies", () => {
  const r = chunkContext("target", { items: [item] });
  assert.deepEqual(r.items[0].retainedChunks, ["target", "helper"]);
  assert.ok(!r.items[0].text.includes("noise"));
});
test("unknown dependency preserves file", () => {
  const bad = {
    ...item,
    chunks: chunks.map((c) =>
      c.id === "target" ? { ...c, dependencies: ["missing"] } : c,
    ),
  };
  assert.equal(chunkContext("target", { items: [bad] }).items[0], bad);
});
test("global fallback and incomplete metadata preserve file", () => {
  assert.equal(
    chunkContext("target", { items: [item], fallback: true }).items[0],
    item,
  );
  const bad = { ...item, text: item.text + "extra" };
  assert.equal(chunkContext("target", { items: [bad] }).items[0], bad);
});
