export async function collectLines(lines, { url, key, meta, fetcher = fetch }) {
  let sent = 0;
  for await (const line of lines) {
    if (!line.trim()) continue;
    const event = JSON.parse(line);
    if (
      !["result", "turn.completed"].includes(event.type) &&
      event.done !== true
    )
      continue;
    const res = await fetcher(new URL("/v1/events", url), {
      method: "POST",
      headers: {
        authorization: "Bearer " + key,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        event: {
          type: event.type,
          agent: event.agent,
          usage: event.usage
            ? Object.fromEntries(
                [
                  "input_tokens",
                  "output_tokens",
                  "cached_input_tokens",
                  "cache_read_input_tokens",
                  "cache_creation_input_tokens",
                ]
                  .filter((k) => Object.hasOwn(event.usage, k))
                  .map((k) => [k, event.usage[k]]),
              )
            : undefined,
          duration_ms: event.duration_ms,
          model: event.model,
          done: event.done,
          prompt_eval_count: event.prompt_eval_count,
          eval_count: event.eval_count,
          total_duration: event.total_duration,
        },
        meta: { ...meta, id: meta.id + ":" + sent },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error("Ingestion failed: " + res.status);
    sent++;
  }
  return sent;
}
