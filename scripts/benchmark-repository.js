import { readFileSync } from "node:fs";
import { repositoryBenchmark } from "../src/repository-benchmark.js";
const [file, model] = process.argv.slice(2);
if (!file || !model)
  throw Error("Usage: node scripts/benchmark-repository.js TASKS MODEL");
console.log(
  JSON.stringify(
    await repositoryBenchmark(JSON.parse(readFileSync(file, "utf8")), {
      model,
      baseUrl: process.env.OLLAMA_URL,
    }),
    null,
    2,
  ),
);
