import test from "node:test";
import assert from "node:assert/strict";
import { verifyCode } from "../src/verify-code.js";
test("invalid jobs rejected before Docker invocation", async () => {
  await assert.rejects(verifyCode({ source: "", cases: [] }), /Invalid/);
  await assert.rejects(
    verifyCode({
      source: "",
      cases: [{ args: [], expected: 1 }],
      image: "other",
    }),
    /Unsupported/,
  );
});
