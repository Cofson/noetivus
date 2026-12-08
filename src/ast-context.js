import { parse } from "acorn";
import { indexSource } from "./source-index.js";
// Conservative subset: only named top-level functions; other syntax stays whole.
export function parseChunks(text) {
  if (typeof text !== "string" || text.length > 250000) return null;
  try {
    const ast = parse(text, { ecmaVersion: "latest", sourceType: "module" });
    const nodes = ast.body.map((n) =>
      n.type === "ExportNamedDeclaration" && n.declaration ? n.declaration : n,
    );
    if (
      !nodes.length ||
      nodes.some((n) => n.type !== "FunctionDeclaration" || !n.id)
    )
      return null;
    const names = new Map(
      nodes.map((n, i) => [n.id.name, String(ast.body[i].start)]),
    );
    if (names.size !== nodes.length) return null;
    const ranges = nodes.map((n, i) => {
      const deps = new Set(),
        pending = [n];
      let unsafe = false;
      while (pending.length) {
        const x = pending.pop();
        if (!x || typeof x !== "object") continue;
        if (x.type === "Identifier") {
          if (["eval", "Function", "globalThis"].includes(x.name))
            unsafe = true;
          if (names.has(x.name)) deps.add(names.get(x.name));
        }
        if (x.type === "ImportExpression" || x.type === "WithStatement")
          unsafe = true;
        for (const v of Object.values(x)) {
          if (Array.isArray(v)) pending.push(...v);
          else if (v && typeof v === "object") pending.push(v);
        }
      }
      return {
        start: ast.body[i].start,
        end: ast.body[i].end,
        symbols: [n.id.name],
        dependencies: [...deps],
        required: unsafe,
      };
    });
    if (ranges.some((n) => n.required)) return null;
    return indexSource(text, ranges);
  } catch {
    return null;
  }
}
export function indexItems(items) {
  return items.map((i) => {
    if (i.chunks || !/\.(?:js|mjs)$/.test(i.path || "")) return i;
    const chunks = parseChunks(i.text);
    return chunks ? { ...i, chunks } : i;
  });
}
