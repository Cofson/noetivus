export async function discoverOllama({
  baseUrl = "http://127.0.0.1:11434",
  fetcher = fetch,
} = {}) {
  const res = await fetcher(new URL("/api/tags", baseUrl), {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Error("Catalog request failed");
  const body = await res.json();
  if (!Array.isArray(body.models)) throw Error("Invalid catalog");
  return body.models.map((m) => {
    if (typeof m.name !== "string" || !m.name) throw Error("Invalid model");
    return {
      provider: "ollama",
      model: m.name,
      version: m.digest ?? "unknown",
    };
  });
}
export function reconcile(previous, current) {
  const key = (m) => JSON.stringify([m.provider, m.model]);
  const old = new Map(previous.map((m) => [key(m), m]));
  return current.filter(
    (m) => !old.has(key(m)) || old.get(key(m)).version !== m.version,
  );
}
