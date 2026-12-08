import { readFileSync, writeFileSync } from "node:fs";
const [
  input = "benchmark-symbols.json",
  output = "benchmark-symbols-evidence.json",
] = process.argv.slice(2);
const evidence = {
  hash: ["src/core.js"],
  select: ["src/context.js"],
  generate: ["src/providers.js"],
  strategy: ["src/strategy-evidence.js"],
  multi: ["src/core.js", "src/providers.js"],
  closure: ["src/dependency-context.js"],
  implicit: ["src/core.js"],
};
const tasks = JSON.parse(readFileSync(input, "utf8"));
writeFileSync(
  output,
  JSON.stringify(
    tasks.map((t) => ({
      ...t,
      answerType:
        t.id === "multi"
          ? "algorithm-list"
          : t.id === "strategy"
            ? "javascript-literal"
            : t.id === "unknown"
              ? "yes-no"
              : ["hash", "select", "generate", "closure", "implicit"].includes(
                    t.id,
                  )
                ? "identifier"
                : "exact",
      evidenceIds:
        t.id === "unknown" ? t.context.map((i) => i.id) : evidence[t.id] || [],
    })),
    null,
    2,
  ),
);
