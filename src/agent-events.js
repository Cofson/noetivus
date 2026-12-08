import { detectAgent, normalize } from "./adapters.js";
// Explicit terminal summaries only; no prompt, transcript or tool payload retention.
export function summarizeAgentEvents(events, meta) {
  const terminal = events.filter(
    (e) => ["result", "turn.completed"].includes(e?.type) && e.usage,
  );
  if (terminal.length !== 1)
    throw Error("Expected exactly one completed execution");
  const e = terminal[0],
    agent = detectAgent(e);
  if (!["claude-code", "codex"].includes(agent))
    throw Error("Unsupported agent");
  if (e.is_error === true || (e.subtype && e.subtype !== "success"))
    throw Error("Unsuccessful execution");
  const result = normalize(e, { ...meta, verified: false });
  for (const k of [
    "input_tokens",
    "output_tokens",
    "cached_tokens",
    "duration_ms",
  ])
    if (!Number.isSafeInteger(result[k]) || result[k] < 0)
      throw Error("Invalid " + k);
  if (
    result.cached_tokens > result.input_tokens ||
    typeof result.model !== "string" ||
    !result.model
  )
    throw Error("Invalid metrics");
  return result;
}
