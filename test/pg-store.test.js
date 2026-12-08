import { test } from "node:test";
import assert from "node:assert/strict";
import { PostgresStore } from "../src/pg-store.js";
test("queries scope by tenant", async () => {
  let args;
  const s = new PostgresStore({
    query: async (...a) => {
      args = a;
      return { rows: [] };
    },
  });
  await s.runs("a");
  assert.deepEqual(args[1], ["a"]);
});
