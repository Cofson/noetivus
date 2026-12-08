import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { boundedJsonl } from "../src/bounded-jsonl.js";
async function read(chunks, options) {
  const a = [];
  for await (const x of boundedJsonl(Readable.from(chunks), options)) a.push(x);
  return a;
}
test("parses split utf8 and lines", async () => {
  const b = Buffer.from('{"x":"é"}\n{"x":2}');
  assert.deepEqual(await read([b.subarray(0, 7), b.subarray(7)]), [
    { x: "é" },
    { x: 2 },
  ]);
});
test("rejects oversized unfinished line", async () =>
  assert.rejects(read(["12345"], { maxLine: 4 }), /Event too large/));
test("rejects total overflow", async () =>
  assert.rejects(read(["{}\n", "{}\n"], { maxTotal: 5 }), /Stream too large/));
