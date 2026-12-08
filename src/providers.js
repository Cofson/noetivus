export async function ollamaGenerate({
  baseUrl = "http://127.0.0.1:11434",
  model,
  prompt,
  options,
  timeoutMs = Number(process.env.OLLAMA_TIMEOUT_MS || 120000),
  fetcher = fetch,
}) {
  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs < 1000 ||
    timeoutMs > 900000
  )
    throw Error("Invalid Ollama timeout");
  const r = await fetcher(new URL("/api/generate", baseUrl), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      ...(options ? { options } : {}),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw Error("Ollama request failed: " + r.status);
  const event = await r.json();
  if (event.done !== true) throw Error("Incomplete generation");
  return event;
}
