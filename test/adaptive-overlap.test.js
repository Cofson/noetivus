import test from "node:test";
import assert from "node:assert/strict";
import { adaptiveCycle } from "../src/adaptive.js";
test("rejects identical content with different IDs before evaluation", async () => {
  const t = {
    id: "a",
    question: "same",
    context: [{ path: "a.js", text: "x" }],
  };
  await assert.rejects(
    adaptiveCycle({
      training: [t],
      holdout: [{ ...t, id: "b" }],
      strategies: [],
      evaluate: () => {
        throw Error("must not run");
      },
    }),
    /overlapping/,
  );
});
