import test from "node:test";
import assert from "node:assert/strict";
import { verifySandbox } from "../src/sandbox.js";
test("requires isolation evidence", async () => {
  await assert.rejects(verifySandbox({ id: "x" }));
  assert.equal(
    (
      await verifySandbox(
        { id: "x" },
        { runner: async () => ({ exitCode: 0, timedOut: false }) },
      )
    ).verified,
    false,
  );
});
