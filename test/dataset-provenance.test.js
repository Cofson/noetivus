import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { datasetProvenance } from "../src/dataset-provenance.js";
import { prepareAgentPrompt } from "../src/agent-prompt.js";
test("pilot provenance hashes full task including cases", () => {
  const read = (p) =>
    JSON.parse(
      readFileSync(new URL("../examples/" + p, import.meta.url), "utf8"),
    );
  const a = read("upstream-training.json"),
    b = read("upstream-holdout.json");
  const first = datasetProvenance(a, b);
  a[0].cases[0].expected = "different";
  assert.notEqual(
    first.entries[0].sha256,
    datasetProvenance(a, b).entries[0].sha256,
  );
});
test("unknown evidence rejected", () =>
  assert.throws(
    () =>
      prepareAgentPrompt({
        question: "q",
        context: [],
        budget: 0,
        evidenceIds: ["missing"],
      }),
    /Unknown evidence/,
  ));
