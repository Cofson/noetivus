import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, detectAgent } from "../src/adapters.js";
import { open, provision, ingest } from "../src/core.js";
const meta = {
  id: "1",
  project: "demo",
  task_type: "fix",
  model: "example",
  success: true,
  duration_ms: 10,
};
test("Claude cache accounting", () => {
  const r = normalize(
    {
      type: "result",
      duration_ms: 12,
      usage: {
        input_tokens: 10,
        cache_read_input_tokens: 20,
        cache_creation_input_tokens: 5,
        output_tokens: 8,
      },
    },
    meta,
  );
  assert.equal(r.input_tokens, 35);
  assert.equal(r.cached_tokens, 20);
  assert.equal(r.verified, false);
});
test("Codex usage", () => {
  const r = normalize(
    {
      type: "turn.completed",
      usage: { input_tokens: 30, cached_input_tokens: 10, output_tokens: 5 },
    },
    meta,
  );
  assert.equal(r.input_tokens, 30);
  assert.equal(r.agent, "codex");
});
test("Ollama nanoseconds and ingestion", () => {
  const r = normalize(
    {
      done: true,
      model: "local",
      prompt_eval_count: 20,
      eval_count: 5,
      total_duration: 2000000,
    },
    meta,
  );
  assert.equal(r.duration_ms, 2);
  const db = open();
  provision(db, "a");
  assert.equal(ingest(db, "a", r), 1);
  db.close();
});
test("unknown agent and generic summary", () => {
  assert.equal(detectAgent({}), "generic");
  const r = normalize(
    { input_tokens: 10, output_tokens: 5, duration_ms: 1 },
    { ...meta, provider: "custom", agent: "custom-cli" },
  );
  assert.equal(r.agent, "custom-cli");
  assert.equal(r.cost_micros, null);
});
