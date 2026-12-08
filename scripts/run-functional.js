import { readFileSync } from "node:fs";
import { validateDataset } from "../src/dataset-validation.js";
import { openFunctionalRegistry } from "../src/functional-registry.js";
import { functionalRuntime } from "../src/functional-runtime.js";
const [file, model] = process.argv.slice(2);
if (
  !file ||
  !model ||
  !process.env.NOETIVUS_FUNCTIONAL_DB ||
  process.env.NOETIVUS_ALLOW_DOCKER !== "1"
)
  throw Error("Task, model, functional DB and Docker opt-in required");
const [task] = validateDataset([JSON.parse(readFileSync(file, "utf8"))]);
const registry = openFunctionalRegistry(process.env.NOETIVUS_FUNCTIONAL_DB);
try {
  console.log(
    JSON.stringify(
      await functionalRuntime(task, {
        registry,
        model,
        baseUrl: process.env.OLLAMA_URL,
        ast: process.env.NOETIVUS_AST === "1",
        maxAttempts: Number(process.env.NOETIVUS_ATTEMPTS || 4),
        retryTokenBudget: Number(process.env.NOETIVUS_RETRY_BUDGET || 4096),
      }),
      null,
      2,
    ),
  );
} finally {
  registry.close();
}
