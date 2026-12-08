import test from "node:test";
import assert from "node:assert/strict";
import { summarizeAgentEvents } from "../src/agent-events.js";
const meta = {
  id: "a",
  project: "p",
  task_type: "coding",
  model: "m",
  success: true,
  duration_ms: 10,
};
test("Codex summary omits raw payload and cannot self-verify", () => {
  const e = {
    type: "turn.completed",
    usage: { input_tokens: 10, output_tokens: 2, cached_input_tokens: 3 },
    prompt: "secret",
  };
  const r = summarizeAgentEvents([e], { ...meta, verified: true });
  assert.equal(r.agent, "codex");
  assert.equal(r.verified, false);
  assert.equal(r.input_tokens, 10);
  assert.equal(r.prompt, undefined);
  assert.throws(() => summarizeAgentEvents([e, e], meta));
});
test("Claude cache accounting", () => {
  const r = summarizeAgentEvents(
    [
      {
        type: "result",
        duration_ms: 10,
        subtype: "success",
        usage: {
          input_tokens: 2,
          cache_read_input_tokens: 3,
          cache_creation_input_tokens: 4,
          output_tokens: 1,
        },
      },
    ],
    meta,
  );
  assert.equal(r.input_tokens, 9);
  assert.equal(r.agent, "claude-code");
});
