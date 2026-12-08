// Rates are operator-supplied USD per million tokens, not live provider prices.
export function sessionCost(usage, rates) {
  const { input, cachedRead = 0, cacheWrite = 0, output } = usage;
  if (
    ![input, cachedRead, cacheWrite, output].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    cachedRead + cacheWrite > input
  )
    throw new Error("Invalid usage");
  const buckets = {
    input: input - cachedRead - cacheWrite,
    cachedRead,
    cacheWrite,
    output,
  };
  const breakdown = {};
  for (const [key, count] of Object.entries(buckets)) {
    if (!count) {
      breakdown[key] = 0;
      continue;
    }
    if (!Number.isFinite(rates[key]) || rates[key] < 0)
      throw new Error("Missing or invalid rate: " + key);
    breakdown[key] = (count * rates[key]) / 1e6;
  }
  return {
    buckets,
    breakdown,
    estimatedUsd: Object.values(breakdown).reduce((a, b) => a + b, 0),
  };
}
export function terminalUsage(event) {
  const u = event.usage ?? {};
  if (event.type === "result")
    return {
      input:
        u.input_tokens +
        (u.cache_read_input_tokens ?? 0) +
        (u.cache_creation_input_tokens ?? 0),
      cachedRead: u.cache_read_input_tokens ?? 0,
      cacheWrite: u.cache_creation_input_tokens ?? 0,
      output: u.output_tokens,
    };
  if (event.type === "turn.completed")
    return {
      input: u.input_tokens,
      cachedRead: u.cached_input_tokens ?? 0,
      output: u.output_tokens,
    };
  throw new Error("Unsupported terminal event");
}
