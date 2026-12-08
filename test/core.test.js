import { test } from "node:test";
import assert from "node:assert/strict";
import {
  open,
  provision,
  authenticate,
  ingest,
  profiles,
  candidates,
} from "../src/core.js";
const run = {
  id: "1",
  project: "app",
  provider: "local",
  model: "model",
  version: "1",
  agent: "cli",
  agent_version: "1",
  task_type: "fix",
  strategy: "baseline",
  input_tokens: 100,
  output_tokens: 50,
  cached_tokens: 20,
  cost_micros: 1000,
  duration_ms: 100,
  retries: 0,
  success: true,
  verified: true,
};
test("tenant isolation and deduplication", () => {
  const db = open();
  const a = provision(db, "a");
  provision(db, "b");
  assert.equal(authenticate(db, a), "a");
  assert.equal(authenticate(db, "wrong"), undefined);
  assert.equal(ingest(db, "a", run), 1);
  assert.equal(ingest(db, "a", run), 0);
  assert.equal(profiles(db, "b").length, 0);
  assert.equal(profiles(db, "a")[0].avg_tokens, 150);
  db.close();
});
test("validation and unknown costs", () => {
  const db = open();
  provision(db, "a");
  assert.throws(() => ingest(db, "a", { ...run, cached_tokens: 101 }));
  ingest(db, "a", { ...run, cost_micros: null });
  assert.equal(profiles(db, "a")[0].cost_per_verified_success_micros, null);
  db.close();
});
test("candidate gating", () => {
  assert.equal(
    candidates([
      { runs: 19, verified_successes: 19, cost_per_verified_success_micros: 1 },
    ]).length,
    0,
  );
  assert.equal(
    candidates([
      {
        runs: 20,
        verified_successes: 19,
        cost_per_verified_success_micros: 10,
      },
    ]).length,
    1,
  );
});
