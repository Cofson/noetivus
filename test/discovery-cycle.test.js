import { test } from "node:test";
import assert from "node:assert/strict";
import { discoveryCycle } from "../src/discovery-cycle.js";
import { open, provision } from "../src/core.js";
test("new model versions persist once", async () => {
  const db = open();
  provision(db, "a");
  const opts = {
    fetcher: async () => ({
      ok: true,
      json: async () => ({ models: [{ name: "x", digest: "v1" }] }),
    }),
  };
  assert.equal((await discoveryCycle(db, "a", opts)).length, 1);
  assert.equal((await discoveryCycle(db, "a", opts)).length, 0);
  db.close();
});
