import { writeFileSync } from "node:fs";
import { loadContext } from "../src/repo-context.js";
const paths = [
  "src/core.js",
  "src/context.js",
  "src/relevance.js",
  "src/dependency-context.js",
  "src/strategy-evidence.js",
  "src/providers.js",
  "src/benchmark.js",
  "src/repository-benchmark.js",
];
const context = loadContext(process.cwd(), paths);
const questions = [
  [
    "auth",
    "In core.js, what hashing algorithm does hash use? Reply only with its lowercase Node crypto algorithm name.",
    "sha256",
  ],
  [
    "context",
    "In context.js, what property of the returned object contains IDs of omitted items? Reply only with the property name.",
    "dropped",
  ],
  [
    "provider",
    "In providers.js, what HTTP method does ollamaGenerate use? Reply only with the uppercase method.",
    "POST",
  ],
  [
    "strategy",
    "In strategy-evidence.js, what value is returned when no eligible training strategy exists? Reply only with the JavaScript literal.",
    "null",
  ],
];
const tasks = questions.map(([id, question, expected]) => ({
  id,
  question,
  expected,
  context,
  budget: Math.ceil(context.reduce((s, i) => s + i.tokens, 0) * 0.65),
}));
writeFileSync(
  process.argv[2] || "benchmark-repository.json",
  JSON.stringify(tasks, null, 2),
);
