import { symbolRoots } from "./symbols.js";
import { rankContext } from "./relevance.js";
export function dependencyContext(question, items, budget) {
  if (!Number.isSafeInteger(budget) || budget < 0)
    throw Error("Invalid budget");
  const ranked = rankContext(question, items),
    byId = new Map(ranked.map((i) => [i.id, i]));
  if (byId.size !== items.length) throw Error("Duplicate context ID");
  const fallback = (reason) => ({ items, dropped: [], fallback: true, reason });
  const q = question.toLowerCase();
  const explicit = ranked.filter((i) => {
    const name = (i.path || "").split("/").pop().toLowerCase();
    return name && q.includes(name);
  });
  // Explicit filenames outweigh incidental lexical matches. Otherwise retain the conservative policy.
  const symbols = symbolRoots(question, ranked);
  // Absence claims require the entire supplied corpus; weak lexical matches are not evidence.
  if (
    /\b(?:is there|does .* exist|anywhere|all files|no such|nonexistent)\b/i.test(
      question,
    )
  )
    return fallback("global-query");
  if (!explicit.length && !symbols.length && !ranked.some((i) => i.required))
    return fallback("low-confidence");
  const roots = ranked.filter(
    (i) =>
      i.required ||
      explicit.includes(i) ||
      symbols.includes(i) ||
      (!explicit.length && !symbols.length && i.priority > 0),
  );
  if (!roots.length) return fallback("no-relevance");
  const seen = new Set(),
    pending = [...roots];
  while (pending.length) {
    const i = pending.pop();
    if (seen.has(i.id)) continue;
    seen.add(i.id);
    for (const id of i.dependencies || []) {
      if (!byId.has(id)) return fallback("missing-dependency");
      pending.push(byId.get(id));
    }
  }
  if (
    ranked.filter((i) => seen.has(i.id)).reduce((s, i) => s + i.tokens, 0) >
    budget
  )
    return fallback("budget-exceeded");
  return {
    items: items.filter((i) => seen.has(i.id)),
    dropped: items.filter((i) => !seen.has(i.id)).map((i) => i.id),
    fallback: false,
    reason: explicit.length
      ? "explicit-file"
      : symbols.length
        ? "symbol"
        : "lexical",
  };
}
