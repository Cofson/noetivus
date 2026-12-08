export function analyzeTrace(events) {
  const seen = new Map(),
    repeated = [];
  let tokens = 0;
  for (const [index, e] of events.entries()) {
    if (
      !Number.isSafeInteger(e.tokens) ||
      e.tokens < 0 ||
      typeof e.fingerprint !== "string"
    )
      throw Error("Invalid trace");
    tokens += e.tokens;
    const key = JSON.stringify([e.kind, e.fingerprint]);
    if (seen.has(key))
      repeated.push({ index: seen.get(key), tokens: e.tokens });
    else seen.set(key, index);
  }
  return {
    tokens,
    repeated,
    repeatedTokens: repeated.reduce((s, e) => s + e.tokens, 0),
  };
}
