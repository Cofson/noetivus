import { test } from "node:test";
import assert from "node:assert/strict";
import { benchmarkReport } from "../src/report.js";
test("reports measured cost and quality separately", () => {
  const r = benchmarkReport(
    [
      {
        id: "x",
        baseline: { cost_micros: 100, passed: true },
        candidate: { cost_micros: 50, passed: true },
      },
    ],
    { minPairs: 1 },
  );
  assert.equal(r.costReduction, 0.5);
  assert.equal(r.eligible, true);
});
