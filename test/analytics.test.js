import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../src/analytics.js";
test("unknown costs remain unknown", () => {
  const r = summarize([
    {
      runs: 2,
      verified_successes: 1,
      priced_runs: 1,
      cost_micros: 10,
      avg_tokens: 20,
    },
  ]);
  assert.equal(r.cost_per_verified_success_micros, null);
  assert.equal(r.avg_tokens, 20);
});
