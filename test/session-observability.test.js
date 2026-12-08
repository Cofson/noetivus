import { test } from "node:test";
import assert from "node:assert/strict";
import { observeSession } from "../src/session-observability.js";
const rates = { input: 1, cachedRead: 0.1, cacheWrite: 2, output: 3 };
test("aggregates Codex turns without retaining command output", () => {
  const turn = { type: "turn.completed", usage: { input_tokens: 10, cached_input_tokens: 5, output_tokens: 2 } };
  const r = observeSession([turn, { type: "item.completed", item: { type: "command_execution", aggregated_output: "secret" } }, turn], "codex", rates);
  assert.equal(r.completed, 2);
  assert.equal(r.usage.input, 20);
  assert.equal(r.toolOutputBytes, 6);
  assert.equal(JSON.stringify(r).includes("secret"), false);
});
test("counts repeated Claude reads without exposing paths", () => {
  const read = { type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: "/private/file" } }] } };
  const result = { type: "result", usage: { input_tokens: 5, output_tokens: 2, cache_read_input_tokens: 10 } };
  const r = observeSession([read, read, result], "claude-code", rates);
  assert.equal(r.repeatedReads, 1);
  assert.equal(r.usage.input, 15);
  assert.equal(JSON.stringify(r).includes("/private"), false);
  assert.throws(() => observeSession([result, result], "claude-code", rates));
});
