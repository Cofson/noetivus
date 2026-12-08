import { readFile } from "node:fs/promises";
import { codingBenchmark } from "../src/coding-benchmark.js";
const [file, model] = process.argv.slice(2);
if (!file || !model)
  throw Error("Usage: node scripts/benchmark-coding.js FILE MODEL");
console.log(
  JSON.stringify(
    await codingBenchmark(JSON.parse(await readFile(file, "utf8")), {
      model,
      baseUrl: process.env.OLLAMA_URL,
    }),
    null,
    2,
  ),
);
