import test from "node:test";
import assert from "node:assert/strict";
import { projectAnalytics } from "../src/project-analytics.js";
test("groups projects", () =>
  assert.equal(
    projectAnalytics([
      {
        project: "a",
        runs: 1,
        verified_successes: 1,
        priced_runs: 1,
        cost_micros: 10,
        avg_tokens: 20,
      },
    ]).length,
    1,
  ));
