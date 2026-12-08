// Consume parser-produced top-level ranges. Unknown syntax stays in the full file.
export function indexSource(text, nodes) {
  if (!Array.isArray(nodes) || !nodes.length) return null;
  let offset = 0;
  const chunks = [];
  for (const n of nodes) {
    if (
      !Number.isSafeInteger(n.start) ||
      !Number.isSafeInteger(n.end) ||
      n.start < offset ||
      n.end <= n.start ||
      n.end > text.length ||
      !Array.isArray(n.symbols) ||
      !Array.isArray(n.dependencies)
    )
      return null;
    chunks.push({
      id: String(n.start),
      text: text.slice(offset, n.end),
      symbols: n.symbols,
      dependencies: n.dependencies,
      required: n.required !== false,
    });
    offset = n.end;
  }
  if (offset < text.length)
    chunks.push({
      id: "tail",
      text: text.slice(offset),
      symbols: [],
      dependencies: [],
      required: true,
    });
  return chunks;
}
