import { tasks } from "../examples/advanced-tasks.js";
import { advancedBenchmark } from "../src/advanced-benchmark.js";
import { verifyCode } from "../src/isolated-verifier.js";
const [level, ...models] = process.argv.slice(2);
if (!["2", "3", "4", "5", "6", "7"].includes(level) || !models.length)
  throw Error("Usage: node scripts/benchmark-levels.js LEVEL MODEL [MODEL...]");
if (level === "7" && models.length < 2)
  throw Error("Level 7 requires two installed models");
const selected = tasks.filter(
  (t) => Number(level) >= 6 || t.level === Number(level),
);
const results = [];
for (const model of models)
  results.push(
    await advancedBenchmark(selected, {
      model,
      baseUrl: process.env.OLLAMA_URL,
      verify: async (t, response) =>
        t.checks
          ? verifyCode(t, response)
          : typeof response === "string" && response.trim() === t.expected,
    }),
  );
console.log(JSON.stringify({ level, results }, null, 2));
