import { test } from "node:test";
import assert from "node:assert/strict";
import { open, provision } from "../src/core.js";
import { initRegistry, recordModels, listModels } from "../src/registry.js";
test("registry isolates tenants", () => {
  const db = open();
  provision(db, "a");
  provision(db, "b");
  initRegistry(db);
  recordModels(db, "a", [{ provider: "local", model: "x", version: "1" }]);
  assert.equal(listModels(db, "a").length, 1);
  assert.equal(listModels(db, "b").length, 0);
  db.close();
});
