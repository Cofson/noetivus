import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { statusLine, recacheUsd } from "../src/claude-statusline.js";

const now = 1_800_000_000;
const input = (cache, extra = {}) => ({
  model: { id: "claude-opus-5-5", display_name: "Opus" },
  cost: { total_cost_usd: 3.124 },
  context_window: { total_input_tokens: 250000 },
  prompt_cache: {
    caching_observed: true,
    warm: true,
    ttl: "1h",
    expires_at: now + 38 * 60,
    recache_tokens_if_cold: 250000,
    ...cache,
  },
  ...extra,
});
const line = (i) => statusLine(i, { now, color: false });

test("prices a re-cache at the model's write price for the cache lifetime", () => {
  // Opus 5.5: $8/M for 1h writes, $5/M for 5m writes.
  assert.equal(recacheUsd("claude-opus-5-5", 250000, "1h"), 2);
  assert.equal(recacheUsd("claude-opus-5-5", 250000, "5m"), 1.25);
  assert.equal(recacheUsd("unknown-model", 250000, "1h"), null);
  assert.equal(recacheUsd("claude-opus-5-5", 0, "1h"), null);
});

test("warm cache: session cost, time left and context", () => {
  assert.equal(line(input()), "$3.12 session · cache warm 38m · 250k ctx");
});

test("warns before an expensive cache expires", () => {
  assert.equal(
    line(input({ expires_at: now + 6 * 60 })),
    "$3.12 session · cache expires in 6m (re-cache 250k ≈ $2.00) · 250k ctx",
  );
  // Cheap to rebuild: no warning.
  assert.equal(
    line(input({ expires_at: now + 6 * 60, recache_tokens_if_cold: 20000 })),
    "$3.12 session · cache warm 6m · 250k ctx",
  );
});

test("cold cache: what the next message costs, and when /clear is cheaper", () => {
  assert.equal(
    line(input({ warm: false, expires_at: null })),
    "$3.12 session · cache cold: next message re-caches 250k ≈ $2.00 · /clear is cheaper for a new task · 250k ctx",
  );
  // Expired by the clock even if the last data still said warm.
  assert.match(line(input({ expires_at: now - 1 })), /cache cold/);
});

test("stays quiet when there is nothing reliable to price", () => {
  // Right after a compaction Claude Code sends null.
  assert.equal(
    line(input({ warm: false, recache_tokens_if_cold: null })),
    "$3.12 session · 250k ctx",
  );
  // No caching observed (provider does not report it).
  assert.equal(
    line(input({ caching_observed: false })),
    "$3.12 session · 250k ctx",
  );
  assert.equal(line({}), "");
  // Unknown model: tokens only.
  assert.match(
    line(input({ warm: false }, { model: { id: "my-proxy" } })),
    /re-caches 250k$|re-caches 250k ·/,
  );
});

test("the script prints one line and survives bad input", () => {
  const run = (stdin) =>
    execFileSync(process.execPath, ["scripts/statusline.js"], {
      input: stdin,
      encoding: "utf8",
      env: { ...process.env, NO_COLOR: "1" },
    });
  assert.match(run(JSON.stringify(input())), /^\$3\.12 session · cache /);
  assert.equal(run("not json"), "\n");
});
