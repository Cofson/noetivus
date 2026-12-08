import { createHash } from "node:crypto";
import { sessionCost, terminalUsage } from "./session-cost.js";

const AGENTS = ["claude-code", "claude-transcript", "codex"];
// Claude Code tools that change a file; a later Read of that file is expected,
// not a redundant re-read.
const WRITE_TOOLS = new Set(["Edit", "MultiEdit", "Write", "NotebookEdit"]);

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

function readTracker() {
  const seen = new Map(); // path hash -> Set of range keys
  const changed = new Set(); // path hashes modified since their last read
  const counts = { repeated: 0, afterChange: 0 };
  return {
    counts,
    paths: () => seen.size,
    read(input) {
      const path = input?.file_path;
      if (typeof path !== "string" || !path) return;
      const key = digest(path);
      const range = JSON.stringify([input.offset ?? null, input.limit ?? null]);
      const ranges = seen.get(key) ?? new Set();
      if (changed.has(key)) {
        counts.afterChange++;
        changed.delete(key);
        ranges.clear();
      } else if (ranges.has(range)) counts.repeated++;
      ranges.add(range);
      seen.set(key, ranges);
    },
    write(input) {
      const path = input?.file_path ?? input?.notebook_path;
      if (typeof path !== "string" || !path) return;
      const key = digest(path);
      if (seen.has(key)) changed.add(key);
    },
  };
}

// Persisted Claude Code transcripts repeat one API message across several
// lines (one per content block). Count each message once, keeping the largest
// value per field in case earlier lines carry partial streaming usage.
function transcriptUsage(event) {
  const u = event.message?.usage;
  if (!u) return null;
  const cachedRead = u.cache_read_input_tokens ?? 0;
  const cacheWrite = u.cache_creation_input_tokens ?? 0;
  return {
    input: (u.input_tokens ?? 0) + cachedRead + cacheWrite,
    cachedRead,
    cacheWrite,
    output: u.output_tokens ?? 0,
  };
}

function shares(values) {
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, total ? v / total : 0]),
  );
}

export function observeSession(events, agent, rates) {
  if (!AGENTS.includes(agent)) throw Error("Unsupported agent");
  const totals = { input: 0, cachedRead: 0, cacheWrite: 0, output: 0 };
  const reads = readTracker();
  const messages = new Map(); // message id -> usage
  let toolCalls = 0,
    toolOutputBytes = 0,
    completed = 0,
    apiErrors = 0,
    reportedCostUsd = null;
  const claude = agent !== "codex";
  for (const e of events) {
    if (!e || typeof e !== "object") throw Error("Invalid event");
    if (
      (agent === "claude-code" && e.type === "result") ||
      (agent === "codex" && e.type === "turn.completed")
    ) {
      if (e.is_error || (e.subtype && e.subtype !== "success"))
        throw Error("Failed terminal event");
      if (Number.isFinite(e.total_cost_usd)) reportedCostUsd = e.total_cost_usd;
      const u = terminalUsage(e);
      sessionCost(u, rates);
      for (const k of Object.keys(totals)) totals[k] += u[k] ?? 0;
      completed++;
    }
    // Claude Code records its own running cost estimate; keep the latest value
    // so operator-rate estimates can be compared against it.
    if (agent === "claude-transcript" && e.type === "cost-state") {
      if (Number.isFinite(e.totalCostUSD)) reportedCostUsd = e.totalCostUSD;
    }
    // Synthetic messages record client-side failures (for example an API or
    // authentication error) and carry no billable usage.
    const failed =
      e.type === "assistant" &&
      (e.isApiErrorMessage === true || e.message?.model === "<synthetic>");
    if (agent === "claude-transcript" && failed) apiErrors++;
    if (agent === "claude-transcript" && e.type === "assistant" && !failed) {
      const id = e.message?.id;
      const u = transcriptUsage(e);
      if (typeof id === "string" && id && u) {
        const prev = messages.get(id);
        messages.set(
          id,
          prev
            ? Object.fromEntries(
                Object.keys(u).map((k) => [k, Math.max(prev[k], u[k])]),
              )
            : u,
        );
      }
    }
    if (claude && ["assistant", "user"].includes(e.type)) {
      const content = e.message?.content;
      for (const item of Array.isArray(content) ? content : []) {
        if (item?.type === "tool_use") {
          toolCalls++;
          if (item.name === "Read") reads.read(item.input);
          if (WRITE_TOOLS.has(item.name)) reads.write(item.input);
        }
        if (item?.type === "tool_result")
          toolOutputBytes += Buffer.byteLength(
            JSON.stringify(item.content ?? ""),
          );
      }
    }
    if (
      agent === "codex" &&
      e.type === "item.completed" &&
      e.item?.type === "command_execution"
    ) {
      toolCalls++;
      if (typeof e.item.aggregated_output === "string")
        toolOutputBytes += Buffer.byteLength(e.item.aggregated_output);
    }
  }
  for (const u of messages.values()) {
    sessionCost(u, rates);
    for (const k of Object.keys(totals)) totals[k] += u[k];
    completed++;
  }
  if (!completed || (agent === "claude-code" && completed !== 1))
    throw Error(
      agent === "claude-transcript"
        ? "No assistant messages with usage"
        : "Expected one Claude result or completed Codex turns",
    );
  const cost = sessionCost(totals, rates);
  return {
    agent,
    completed,
    toolCalls,
    // Same path and range read again with no intervening edit by the agent.
    repeatedReads: reads.counts.repeated,
    // Re-read after the agent edited the file: usually expected, not waste.
    readsAfterEdit: reads.counts.afterChange,
    uniqueReadPaths: reads.paths(),
    apiErrors,
    toolOutputBytes,
    usage: totals,
    cost,
    tokenShare: shares(cost.buckets),
    costShare: shares(cost.breakdown),
    // Cost reported by the agent itself, when present. Differences from
    // cost.estimatedUsd point to rate or parsing problems.
    reportedCostUsd,
    verified: false,
  };
}
