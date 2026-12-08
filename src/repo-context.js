import { readFileSync, realpathSync } from "node:fs";
import { resolve, relative, dirname, posix, isAbsolute } from "node:path";
export function loadContext(root, paths) {
  const base = realpathSync(root),
    known = new Set(paths);
  return paths.map((path) => {
    if (isAbsolute(path) || path.split("/").includes(".."))
      throw Error("Invalid path");
    const full = realpathSync(resolve(base, path)),
      rel = relative(base, full);
    if (rel === ".." || rel.startsWith("../") || isAbsolute(rel))
      throw Error("Path escapes repository");
    const text = readFileSync(full, "utf8");
    const dependencies = [];
    // Static relative ESM imports only; unsupported syntax requires explicit metadata.
    for (const m of text.matchAll(
      /(?:\bfrom\s*|\bimport\s*)['"](\.[^'"]+)['"]/g,
    )) {
      const target = posix.normalize(posix.join(posix.dirname(path), m[1]));
      dependencies.push(
        [target, target + ".js", target + "/index.js"].find((p) =>
          known.has(p),
        ) || target,
      );
    }
    return {
      id: path,
      path,
      text,
      tokens: Math.ceil(text.length / 3),
      dependencies: [...new Set(dependencies)],
    };
  });
}
