import { createHash } from "node:crypto";
import { sessionCost, terminalUsage } from "./session-cost.js";

export function observeSession(events, agent, rates) {
  if (!["claude-code", "codex"].includes(agent)) throw Error("Unsupported agent");
  const totals = { input: 0, cachedRead: 0, cacheWrite: 0, output: 0 };
  const reads = new Set();
  let repeatedReads = 0, toolCalls = 0, toolOutputBytes = 0, completed = 0;
  function read(path) {
    if (typeof path !== "string" || !path) return;
    const hash = createHash("sha256").update(path).digest("hex");
    if (reads.has(hash)) repeatedReads++;
    reads.add(hash);
  }
  for (const e of events) {
    if (!e || typeof e !== "object") throw Error("Invalid event");
    if ((agent === "claude-code" && e.type === "result") ||
        (agent === "codex" && e.type === "turn.completed")) {
      if (e.is_error || (e.subtype && e.subtype !== "success")) throw Error("Failed terminal event");
      const u = terminalUsage(e);
      sessionCost(u, rates);
      for (const k of Object.keys(totals)) totals[k] += u[k] ?? 0;
      completed++;
    }
    if (agent === "claude-code" && ["assistant", "user"].includes(e.type)) {
      for (const item of e.message?.content ?? []) {
        if (item.type === "tool_use") {
          toolCalls++;
          if (item.name === "Read") read(item.input?.file_path);
        }
        if (item.type === "tool_result")
          toolOutputBytes += Buffer.byteLength(JSON.stringify(item.content ?? ""));
      }
    }
    if (agent === "codex" && e.type === "item.completed" && e.item?.type === "command_execution") {
      toolCalls++;
      if (typeof e.item.aggregated_output === "string")
        toolOutputBytes += Buffer.byteLength(e.item.aggregated_output);
    }
  }
  if (!completed || (agent === "claude-code" && completed !== 1))
    throw Error("Expected one Claude result or completed Codex turns");
  return { agent, completed, toolCalls, repeatedReads, uniqueReadPaths: reads.size,
    toolOutputBytes, usage: totals, cost: sessionCost(totals, rates), verified: false };
}
