import test from "node:test";
import assert from "node:assert/strict";
import { verifiedBenchmark } from "../src/verified-benchmark.js";
test("rejects digest change between pairs", async () => {
  let n = 0;
  await assert.rejects(
    verifiedBenchmark([{ id: "a" }, { id: "b" }], {
      execute: async () => ({
        modelVersion: ++n <= 2 ? "v1" : "v2",
        tokens: 1,
        verified: true,
      }),
    }),
    /Model changed across benchmark/,
  );
});
