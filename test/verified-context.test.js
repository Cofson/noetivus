import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dependencyContext } from "../src/dependency-context.js";
import { verifiedBenchmark } from "../src/verified-benchmark.js";
test("context benchmark retains required rule dependency and removes noise", () => {
  const tasks = JSON.parse(
    readFileSync(
      new URL("../examples/verified-context-benchmark.json", import.meta.url),
      "utf8",
    ),
  );
  for (const t of tasks) {
    const selected = dependencyContext(t.question, t.context, t.budget);
    assert.equal(selected.fallback, false);
    assert.deepEqual(
      selected.items.map((i) => i.id),
      t.evidenceIds,
    );
  }
});
test("missing evidence fails quality gate even when output passes", async () => {
  const r = await verifiedBenchmark([{ id: "x" }], {
    execute: async (t, { enabled }) => ({
      tokens: enabled ? 5 : 10,
      verified: true,
      strategy: enabled ? "chunk" : "baseline",
      fallback: false,
      contextReduced: enabled,
      missingEvidence: enabled ? ["rule"] : [],
    }),
  });
  assert.equal(r.qualityGate, false);
  assert.equal(r.missingEvidenceCount, 1);
});
