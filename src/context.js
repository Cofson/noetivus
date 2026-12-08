export function selectContext(items, budget) {
  if (!Number.isSafeInteger(budget) || budget < 0)
    throw Error("Invalid budget");
  const ids = new Set();
  for (const i of items) {
    if (
      typeof i.id !== "string" ||
      ids.has(i.id) ||
      !Number.isSafeInteger(i.tokens) ||
      i.tokens < 0 ||
      !Number.isFinite(i.priority)
    )
      throw Error("Invalid context");
    ids.add(i.id);
  }
  const required = items.filter((i) => i.required);
  let used = required.reduce((s, i) => s + i.tokens, 0);
  if (used > budget) throw Error("Required context exceeds budget");
  const selected = new Set(required.map((i) => i.id));
  for (const i of items
    .filter((i) => !i.required)
    .sort((a, b) => b.priority - a.priority)) {
    if (used + i.tokens <= budget) {
      selected.add(i.id);
      used += i.tokens;
    }
  }
  return {
    items: items.filter((i) => selected.has(i.id)),
    used,
    dropped: items.filter((i) => !selected.has(i.id)).map((i) => i.id),
  };
}
