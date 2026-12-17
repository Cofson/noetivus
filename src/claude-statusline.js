// A one-line status for Claude Code's statusLine setting. It reads the JSON
// Claude Code passes on stdin and adds one thing Claude Code does not show:
// what the cached context is worth in dollars, before and after the cache
// goes cold. All numbers come from Claude Code's own fields
// (https://code.claude.com/docs/en/statusline#prompt-cache-fields); only the
// price is ours (list price, src/claude-pricing.js).
import { messageCost } from "./claude-pricing.js";

// Warn this long before the cache expires.
const SOON_S = 10 * 60;
// Below this re-cache cost, expiry is not worth a warning.
const WORTH_USD = 0.5;

const usd = (v) => "$" + v.toFixed(v >= 10 ? 1 : 2);
const tokens = (v) =>
  v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : Math.round(v / 1000) + "k";
const minutes = (s) =>
  s >= 3600
    ? Math.floor(s / 3600) +
      "h" +
      String(Math.floor((s % 3600) / 60)).padStart(2, "0")
    : Math.max(1, Math.round(s / 60)) + "m";

// Price of writing n tokens to the cache with this model and lifetime.
export function recacheUsd(model, n, ttl) {
  if (!n) return null;
  const c = messageCost(model, {
    cache_creation_input_tokens: n,
    cache_creation: ttl === "1h" ? { ephemeral_1h_input_tokens: n } : {},
  });
  return c ? c.total : null;
}

export function statusLine(
  input,
  { now = Date.now() / 1000, color = true } = {},
) {
  const paint = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
  const parts = [];
  const cost = input?.cost?.total_cost_usd;
  if (Number.isFinite(cost)) parts.push(usd(cost) + " session");

  const ctx = input?.context_window?.total_input_tokens;
  const pc = input?.prompt_cache;
  const model = input?.model?.id;
  if (pc?.caching_observed) {
    // null right after a compaction, until the next request: then there is
    // nothing reliable to price, and no line is better than a wrong one.
    const n = pc.recache_tokens_if_cold ?? 0;
    const price = recacheUsd(model, n, pc.ttl);
    const priceText =
      price == null ? tokens(n) : `${tokens(n)} ≈ ${usd(price)}`;
    const left = Number.isFinite(pc.expires_at) ? pc.expires_at - now : null;
    if (pc.warm && left != null && left > 0) {
      if (left <= SOON_S && (price ?? 0) >= WORTH_USD)
        parts.push(
          paint(
            "33",
            `cache expires in ${minutes(left)} (re-cache ${priceText})`,
          ),
        );
      else parts.push(`cache warm ${minutes(left)}`);
    } else if (n)
      parts.push(
        paint("31", `cache cold: next message re-caches ${priceText}`) +
          ((price ?? 0) >= WORTH_USD
            ? " · /clear is cheaper for a new task"
            : ""),
      );
  }
  if (Number.isFinite(ctx) && ctx > 0) parts.push(tokens(ctx) + " ctx");
  return parts.join(" · ");
}
