import { test } from "node:test";
import assert from "node:assert/strict";
import { open, provision } from "../src/core.js";
import { initAudit, appendAudit, readAudit } from "../src/audit-store.js";
test("audit access is tenant scoped", () => {
  const db = open();
  provision(db, "a");
  initAudit(db);
  const actor = { id: "x", org: "a", role: "admin" };
  appendAudit(db, { actor, org: "a", action: "read", outcome: "success" });
  assert.equal(readAudit(db, actor, "a").length, 1);
  assert.throws(() => readAudit(db, actor, "b"));
  db.close();
});
