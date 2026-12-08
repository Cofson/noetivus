import { test } from "node:test";
import assert from "node:assert/strict";
import { migrate } from "../src/postgres.js";
test("migration rolls back on failure", async () => {
  const calls = [];
  await assert.rejects(
    migrate({
      query: async (q) => {
        calls.push(q);
        if (q.startsWith("CREATE")) throw Error("fail");
      },
    }),
  );
  assert.equal(calls.at(-1), "ROLLBACK");
});
