import { test } from "node:test";
import assert from "node:assert/strict";
import { discoverOllama, reconcile } from "../src/discovery.js";
test("catalog and version changes", async () => {
  const rows = await discoverOllama({
    fetcher: async () => ({
      ok: true,
      json: async () => ({ models: [{ name: "x", digest: "v2" }] }),
    }),
  });
  assert.equal(
    reconcile([{ provider: "ollama", model: "x", version: "v1" }], rows).length,
    1,
  );
  assert.equal(reconcile(rows, rows).length, 0);
});
