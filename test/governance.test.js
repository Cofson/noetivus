import { test } from "node:test";
import assert from "node:assert/strict";
import { authorize, auditRecord } from "../src/governance.js";
test("tenant and role checks", () => {
  const actor = { id: "a", org: "one", role: "viewer" };
  assert.equal(authorize(actor, "two", "read"), false);
  assert.equal(authorize(actor, "one", "ingest"), false);
  assert.equal(
    auditRecord({ actor, org: "one", action: "read", outcome: "success" })
      .actor,
    "a",
  );
});
