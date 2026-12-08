import { readdirSync, readFileSync } from "node:fs";
import { resolve, dirname, relative } from "node:path";
import { parse } from "acorn";

const root = process.cwd();
const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? files(resolve(dir, e.name))
      : e.name.endsWith(".js")
        ? [resolve(dir, e.name)]
        : [],
  );
const sources = files(resolve(root, "src"));
const scripts = files(resolve(root, "scripts"));
const tests = files(resolve(root, "test"));
const known = new Set([
  ...sources,
  ...scripts,
  ...tests,
  ...files(resolve(root, "examples")),
]);
const graph = new Map();
const unresolved = [];
for (const file of known) {
  const ast = parse(readFileSync(file, "utf8"), {
    ecmaVersion: "latest",
    sourceType: "module",
  });
  const edges = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (
      [
        "ImportDeclaration",
        "ExportNamedDeclaration",
        "ExportAllDeclaration",
        "ImportExpression",
      ].includes(node.type) &&
      node.source
    ) {
      const spec = node.source.value;
      if (typeof spec !== "string")
        unresolved.push(relative(root, file) + ": dynamic import");
      else if (spec.startsWith(".")) {
        const target = resolve(dirname(file), spec);
        if (known.has(target)) edges.push(target);
        else unresolved.push(relative(root, file) + ": " + spec);
      }
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === "object") visit(value);
    }
  }
  visit(ast);
  graph.set(file, edges);
}
function reachable(roots) {
  const seen = new Set();
  function visit(file) {
    if (seen.has(file)) return;
    seen.add(file);
    for (const dep of graph.get(file) ?? []) visit(dep);
  }
  roots.forEach(visit);
  return seen;
}
const runtime = reachable([resolve(root, "src/server.js"), ...scripts]);
const tested = reachable(tests);
const names = (list) => list.map((f) => relative(root, f)).sort();
console.log(
  JSON.stringify(
    {
      runtimeReachable: names(sources.filter((f) => runtime.has(f))),
      testOnly: names(sources.filter((f) => !runtime.has(f) && tested.has(f))),
      unreferenced: names(
        sources.filter((f) => !runtime.has(f) && !tested.has(f)),
      ),
      unresolved,
      limitations:
        "Static ESM graph only; subprocess entrypoints, external consumers and computed paths require manual review. Not a deletion list.",
    },
    null,
    2,
  ),
);
