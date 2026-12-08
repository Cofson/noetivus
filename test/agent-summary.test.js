import test from "node:test";
import assert from "node:assert/strict";
import { agentSummary } from "../src/agent-summary.js";
test("excludes raw prompt", () =>
  assert.equal(
    agentSummary(
      {
        done: true,
        eval_count: 2,
        prompt_eval_count: 3,
        total_duration: 1000000,
        prompt: "secret",
      },
      { id: "a", model: "m" },
    ).prompt,
    undefined,
  ));
