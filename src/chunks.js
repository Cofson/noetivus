// Only explicitly bounded, independently supplied chunks are eligible.
// Never infer JavaScript syntax boundaries using regular expressions.
export function chunkContext(question, selected) {
  if (selected.fallback) return selected;
  const words = new Set(question.match(/[A-Za-z_$][\w$]*/g) || []);
  const items = selected.items.map((item) => {
    const chunks = item.chunks;
    if (item.required || !Array.isArray(chunks) || !chunks.length) return item;
    const ids = new Map(chunks.map((c) => [c.id, c]));
    if (
      ids.size !== chunks.length ||
      chunks.some(
        (c) =>
          typeof c.id !== "string" ||
          typeof c.text !== "string" ||
          !Array.isArray(c.symbols) ||
          !Array.isArray(c.dependencies),
      ) ||
      chunks.map((c) => c.text).join("") !== item.text
    )
      return item;
    const roots = chunks.filter((c) => c.symbols.some((s) => words.has(s)));
    if (!roots.length) return item;
    const seen = new Set(),
      pending = [...roots, ...chunks.filter((c) => c.required)];
    while (pending.length) {
      const c = pending.pop();
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      for (const id of c.dependencies) {
        if (!ids.has(id)) return item;
        pending.push(ids.get(id));
      }
    }
    if (seen.size === chunks.length) return item;
    return {
      ...item,
      text: chunks
        .filter((c) => seen.has(c.id))
        .map((c) => c.text)
        .join("\n/* omitted context */\n"),
      retainedChunks: [...seen],
    };
  });
  return { ...selected, items };
}
