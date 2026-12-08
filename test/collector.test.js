import { test } from "node:test";
import assert from "node:assert/strict";
import { collectLines } from "../src/collector.js";
test("filters nonterminal events", async () => {
  let calls = 0;
  assert.equal(
    await collectLines(['{"type":"start"}', '{"type":"result"}'], {
      url: "http://localhost",
      key: "x",
      meta: { id: "r" },
      fetcher: async () => {
        calls++;
        return { ok: true };
      },
    }),
    1,
  );
  assert.equal(calls, 1);
});
