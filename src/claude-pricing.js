// Claude API list prices in USD per million tokens.
// Source: https://platform.claude.com/docs/en/about-claude/pricing
// Checked 2026-12-08. Prices change: override with a rates file when needed.
// For Pro, Max, Team and Enterprise seat plans these are API-equivalent
// figures, not amounts billed.
export const PRICING_AS_OF = "2026-12-08";
export const PRICING_SOURCE =
  "https://platform.claude.com/docs/en/about-claude/pricing";

// [input, 5m cache write, 1h cache write, cache hit, output]
const p = (input, write5m, write1h, hit, output, extra = {}) => ({
  input,
  write5m,
  write1h,
  hit,
  output,
  ...extra,
});
// Models released before Claude 4.6 do not take the US-only 1.1x multiplier.
const legacy = { noGeo: true };

export const CLAUDE_PRICES = {
  "claude-fable-5-2": p(8, 10, 16, 0.2, 40, { fast: [16, 80] }),
  "claude-mythos-5-2": p(8, 10, 16, 0.2, 40, { fast: [16, 80] }),
  "claude-fable-5-1": p(10, 12.5, 20, 0.25, 50),
  "claude-mythos-5-1": p(10, 12.5, 20, 0.25, 50),
  "claude-fable-5": p(10, 12.5, 20, 1, 50),
  "claude-mythos-5": p(10, 12.5, 20, 1, 50),
  "claude-opus-5-5": p(4, 5, 8, 0.2, 20, { fast: [8, 40] }),
  "claude-opus-5": p(5, 6.25, 10, 0.5, 25, { fast: [10, 50] }),
  "claude-opus-4-8": p(5, 6.25, 10, 0.5, 25),
  "claude-opus-4-7": p(5, 6.25, 10, 0.5, 25),
  "claude-opus-4-6": p(5, 6.25, 10, 0.5, 25),
  "claude-opus-4-5": p(5, 6.25, 10, 0.5, 25, legacy),
  "claude-opus-4-1": p(15, 18.75, 30, 1.5, 75, legacy),
  "claude-opus-4": p(15, 18.75, 30, 1.5, 75, legacy),
  "claude-sonnet-5-5": p(2, 2.5, 4, 0.1, 10),
  "claude-sonnet-5": p(2, 2.5, 4, 0.2, 10),
  "claude-sonnet-4-6": p(3, 3.75, 6, 0.3, 15),
  "claude-sonnet-4-5": p(3, 3.75, 6, 0.3, 15, legacy),
  "claude-sonnet-4": p(3, 3.75, 6, 0.3, 15, legacy),
  // Haiku 5.5 is priced per request by prompt length (all input incl. cache).
  "claude-haiku-5-5": p(0.1, 0.125, 0.2, 0.01, 0.5, {
    over: { threshold: 100000, prices: p(0.5, 0.625, 1, 0.05, 2.5) },
  }),
  "claude-haiku-4-5": p(1, 1.25, 2, 0.1, 5, legacy),
};

// Model IDs in transcripts may carry a date or provider suffix
// (claude-opus-4-8-20260528, us.anthropic.claude-sonnet-4-5-20250929-v1:0).
// Longest key first, so claude-opus-4-8 wins over claude-opus-4.
export function priceKey(model, table = CLAUDE_PRICES) {
  if (typeof model !== "string") return null;
  const start = model.toLowerCase().indexOf("claude-");
  if (start < 0) return null;
  // Claude Code may append a context marker such as [1m].
  const id = model
    .toLowerCase()
    .slice(start)
    .replace(/\[[^\]]*\]$/, "");
  const keys = Object.keys(table).sort((a, b) => b.length - a.length);
  return (
    keys.find((k) => id === k || new RegExp("^" + k + "-\\d{8}").test(id)) ??
    null
  );
}

// usage: raw Claude usage object from one API response.
// Returns null when the model is unknown.
export function messageCost(model, usage, table = CLAUDE_PRICES) {
  const key = priceKey(model, table);
  let price = key ? table[key] : null;
  if (!price || !usage) return null;
  const n = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
  const input = n(usage.input_tokens);
  const hit = n(usage.cache_read_input_tokens);
  const write = n(usage.cache_creation_input_tokens);
  const detail = usage.cache_creation ?? {};
  let write1h = n(detail.ephemeral_1h_input_tokens);
  if (write1h > write) write1h = write;
  // Unattributed cache writes are priced at the 5-minute rate.
  const write5m = write - write1h;
  const output = n(usage.output_tokens);
  if (price.over && input + hit + write > price.over.threshold)
    price = { ...price, ...price.over.prices };
  let rates = price;
  if (usage.speed === "fast" && price.fast) {
    const [fi, fo] = price.fast;
    const k = fi / price.input;
    rates = {
      input: fi,
      write5m: price.write5m * k,
      write1h: price.write1h * k,
      hit: price.hit * k,
      output: fo,
    };
  }
  const geo = usage.inference_geo === "us" && !price.noGeo ? 1.1 : 1;
  const usd = {
    input: (input * rates.input * geo) / 1e6,
    cacheWrite:
      ((write5m * rates.write5m + write1h * rates.write1h) * geo) / 1e6,
    cachedRead: (hit * rates.hit * geo) / 1e6,
    output: (output * rates.output * geo) / 1e6,
  };
  return {
    key,
    usd,
    total: usd.input + usd.cacheWrite + usd.cachedRead + usd.output,
  };
}
