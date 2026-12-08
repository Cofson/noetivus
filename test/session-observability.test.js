import { test } from "node:test";
import assert from "node:assert/strict";
import { observeSession } from "../src/session-observability.js";
const rates = { input: 1, cachedRead: 0.1, cacheWrite: 2, output: 3 };
test("aggregates Codex turns without retaining command output", () => {
  const turn = {
    type: "turn.completed",
    usage: { input_tokens: 10, cached_input_tokens: 5, output_tokens: 2 },
  };
  const r = observeSession(
    [
      turn,
      {
        type: "item.completed",
        item: { type: "command_execution", aggregated_output: "secret" },
      },
      turn,
    ],
    "codex",
    rates,
  );
  assert.equal(r.completed, 2);
  assert.equal(r.usage.input, 20);
  assert.equal(r.toolOutputBytes, 6);
  assert.equal(JSON.stringify(r).includes("secret"), false);
});
test("counts repeated Claude reads without exposing paths", () => {
  const read = {
    type: "assistant",
    message: {
      content: [
        {
          type: "tool_use",
          name: "Read",
          input: { file_path: "/private/file" },
        },
      ],
    },
  };
  const result = {
    type: "result",
    usage: { input_tokens: 5, output_tokens: 2, cache_read_input_tokens: 10 },
  };
  const r = observeSession([read, read, result], "claude-code", rates);
  assert.equal(r.repeatedReads, 1);
  assert.equal(r.usage.input, 15);
  assert.equal(JSON.stringify(r).includes("/private"), false);
  assert.throws(() => observeSession([result, result], "claude-code", rates));
});

const assistant = (id, content, usage) => ({
  type: "assistant",
  message: { id, content, usage },
});
const tool = (name, input) => ({ type: "tool_use", name, input });

test("transcript mode counts each API message once", () => {
  const usage = {
    input_tokens: 10,
    cache_read_input_tokens: 100,
    cache_creation_input_tokens: 20,
    output_tokens: 5,
  };
  const r = observeSession(
    [
      assistant("m1", [{ type: "text", text: "x" }], {
        ...usage,
        output_tokens: 1,
      }),
      assistant("m1", [tool("Read", { file_path: "/a" })], usage),
      assistant("m2", [{ type: "text", text: "y" }], usage),
      {
        type: "user",
        message: { content: [{ type: "tool_result", content: "abc" }] },
      },
    ],
    "claude-transcript",
    rates,
  );
  assert.equal(r.completed, 2);
  assert.deepEqual(r.usage, {
    input: 260,
    cachedRead: 200,
    cacheWrite: 40,
    output: 10,
  });
  assert.equal(r.toolCalls, 1);
  assert.equal(r.toolOutputBytes, 5);
});

test("transcript mode rejects sessions without usage", () => {
  assert.throws(
    () =>
      observeSession(
        [assistant("m1", [], undefined)],
        "claude-transcript",
        rates,
      ),
    /No assistant messages/,
  );
});

test("re-reads after an edit and different ranges are not repeated reads", () => {
  const usage = { input_tokens: 1, output_tokens: 1 };
  const r = observeSession(
    [
      assistant("m1", [tool("Read", { file_path: "/a" })], usage),
      assistant(
        "m2",
        [tool("Read", { file_path: "/a", offset: 100, limit: 50 })],
        usage,
      ),
      assistant("m3", [tool("Edit", { file_path: "/a" })], usage),
      assistant("m4", [tool("Read", { file_path: "/a" })], usage),
      assistant("m5", [tool("Read", { file_path: "/a" })], usage),
      assistant("m6", [tool("Read", { file_path: "/b" })], usage),
    ],
    "claude-transcript",
    rates,
  );
  assert.equal(r.repeatedReads, 1);
  assert.equal(r.readsAfterEdit, 1);
  assert.equal(r.uniqueReadPaths, 2);
});

test("reports cost share separately from token share", () => {
  const r = observeSession(
    [
      assistant("m1", [], {
        input_tokens: 0,
        cache_read_input_tokens: 900,
        output_tokens: 100,
      }),
    ],
    "claude-transcript",
    rates,
  );
  // 900 cached tokens are 90% of tokens but cost 90/390 of the total.
  assert.equal(r.tokenShare.cachedRead, 0.9);
  assert.ok(Math.abs(r.costShare.cachedRead - 90 / 390) < 1e-12);
  assert.ok(Math.abs(r.costShare.output - 300 / 390) < 1e-12);
});

test("transcript mode skips synthetic error messages", () => {
  const error = {
    type: "assistant",
    isApiErrorMessage: true,
    message: {
      id: "e1",
      model: "<synthetic>",
      content: [{ type: "text", text: "Authentication error" }],
      usage: { input_tokens: 0, output_tokens: 0 },
    },
  };
  assert.throws(
    () => observeSession([error], "claude-transcript", rates),
    /No assistant messages/,
  );
  const ok = assistant("m1", [], { input_tokens: 10, output_tokens: 1 });
  const r = observeSession([error, ok], "claude-transcript", rates);
  assert.equal(r.completed, 1);
  assert.equal(r.apiErrors, 1);
});

test("reports the agent's own cost when present", () => {
  const ok = assistant("m1", [], { input_tokens: 10, output_tokens: 1 });
  const r = observeSession(
    [
      ok,
      { type: "cost-state", totalCostUSD: 0.5 },
      { type: "cost-state", totalCostUSD: 0.75 },
    ],
    "claude-transcript",
    rates,
  );
  assert.equal(r.reportedCostUsd, 0.75);
  const result = {
    type: "result",
    total_cost_usd: 0.2,
    usage: { input_tokens: 5, output_tokens: 2 },
  };
  assert.equal(
    observeSession([result], "claude-code", rates).reportedCostUsd,
    0.2,
  );
  assert.equal(
    observeSession([ok], "claude-transcript", rates).reportedCostUsd,
    null,
  );
});
