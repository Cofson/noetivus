// Normalize completed execution summaries, never raw prompts or source code.
export function detectAgent(event) {
  if (!event || typeof event !== "object") throw Error("Invalid event");
  if (event.agent) {
    const name = String(event.agent).toLowerCase();
    if (["claude-code", "codex", "ollama"].includes(name)) return name;
    return "generic";
  }
  if (event.type === "result" && event.usage && "duration_ms" in event)
    return "claude-code";
  if (event.type === "turn.completed" && event.usage) return "codex";
  if (event.done === true && "eval_count" in event) return "ollama";
  return "generic";
}
export function normalize(event, meta) {
  const agent = detectAgent(event),
    u = event.usage ?? {};
  const base = {
    id: meta.id,
    project: meta.project,
    task_type: meta.task_type,
    strategy: meta.strategy ?? "baseline",
    version: meta.version ?? "unknown",
    agent_version: meta.agent_version ?? "unknown",
    retries: meta.retries ?? 0,
    success: meta.success,
    verified: meta.verified ?? false,
    cost_micros: meta.cost_micros ?? null,
  };
  let metrics;
  if (agent === "claude-code") {
    const cached = u.cache_read_input_tokens ?? 0;
    metrics = {
      provider: "anthropic",
      model: meta.model ?? event.model,
      input_tokens:
        u.input_tokens + cached + (u.cache_creation_input_tokens ?? 0),
      cached_tokens: cached,
      output_tokens: u.output_tokens,
      duration_ms: event.duration_ms,
    };
  } else if (agent === "codex") {
    metrics = {
      provider: meta.provider ?? "openai",
      model: meta.model,
      input_tokens: u.input_tokens,
      cached_tokens: u.cached_input_tokens ?? 0,
      output_tokens: u.output_tokens,
      duration_ms: meta.duration_ms,
    };
  } else if (agent === "ollama") {
    metrics = {
      provider: meta.provider ?? "ollama",
      model: meta.model ?? event.model,
      input_tokens: event.prompt_eval_count,
      output_tokens: event.eval_count,
      cached_tokens: 0,
      duration_ms: Math.round(event.total_duration / 1e6),
    };
  } else {
    metrics = {
      provider: meta.provider,
      model: meta.model,
      input_tokens: event.input_tokens,
      output_tokens: event.output_tokens,
      cached_tokens: event.cached_tokens ?? 0,
      duration_ms: event.duration_ms,
    };
  }
  return {
    ...base,
    ...metrics,
    agent: agent === "generic" ? (meta.agent ?? "generic") : agent,
  };
}
