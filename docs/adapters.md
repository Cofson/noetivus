# Execution adapters

Import `normalize(event, meta)` from `src/adapters.js` and submit its output to the existing authenticated POST /v1/runs endpoint.

Supported shapes: Claude Code result summaries, Codex turn.completed usage events, Ollama completed generation responses, and generic normalized usage summaries. Detection is based on event shape or an explicit agent field; it is not machine-wide process discovery.

Supply metadata: id, project, task_type, success, model (when absent from the event), duration_ms (Codex), and optionally version, agent_version, strategy, retries, cost_micros, verified. Use one unique ID per measured execution. Unknown versions remain unknown; do not infer verification from process exit. For Codex, a turn is not necessarily a complete engineering task. Aggregate upstream before comparing task efficiency.

Claude input includes uncached, cache-read and cache-creation input. Codex cached input is already included in total input. Ollama durations are converted from nanoseconds to milliseconds. Ollama cached usage is not exposed by this adapter and is represented as zero in the current schema.

No raw prompt or source content is copied into normalized output. These are offline adapters, not live integrations; provider payload compatibility must be validated against real fixtures before production use.
