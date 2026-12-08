import { readFileSync } from "node:fs";
import { repeatedBenchmark } from "../src/repeated-benchmark.js";
const [file, model, repeats = "3"] = process.argv.slice(2);
if (!file || !model)
  throw Error("Usage: node scripts/benchmark-repeat.js TASKS MODEL [REPEATS]");
console.log(
  JSON.stringify(
    await repeatedBenchmark(JSON.parse(readFileSync(file, "utf8")), {
      model,
      baseUrl: process.env.OLLAMA_URL,
      repeats: Number(repeats),
      chunking: process.env.NOETIVUS_CHUNKING !== "0",
    }),
    null,
    2,
  ),
);
