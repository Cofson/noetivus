import { test } from "node:test";
import assert from "node:assert/strict";
import { ollamaGenerate } from "../src/providers.js";
test("requests nonstreaming generation", async () => {
  const r = await ollamaGenerate({
    model: "x",
    prompt: "test",
    fetcher: async (u, o) => {
      assert.equal(JSON.parse(o.body).stream, false);
      return { ok: true, json: async () => ({ done: true }) };
    },
  });
  assert.equal(r.done, true);
});
