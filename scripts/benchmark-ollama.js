import { readFile } from "node:fs/promises";
import { measure } from "../src/live-benchmark.js";
const [file, model] = process.argv.slice(2);
if (!file || !model)
  throw Error("Usage: node scripts/benchmark-ollama.js tasks.json model");
console.log(
  JSON.stringify(
    await measure(JSON.parse(await readFile(file, "utf8")), {
      model,
      baseUrl: process.env.OLLAMA_URL,
    }),
    null,
    2,
  ),
);
