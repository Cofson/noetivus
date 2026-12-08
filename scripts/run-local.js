import { readFileSync } from "node:fs";
import { openPolicyStore } from "../src/local-policy-store.js";
import { localExecution } from "../src/local-execution.js";
const [file, model] = process.argv.slice(2);
if (!file || !model || !process.env.NOETIVUS_POLICY_DB)
  throw Error(
    "Usage: NOETIVUS_POLICY_DB=path node scripts/run-local.js TASK MODEL",
  );
const task = JSON.parse(readFileSync(file, "utf8")),
  store = openPolicyStore(process.env.NOETIVUS_POLICY_DB);
try {
  console.log(
    JSON.stringify(
      await localExecution({
        question: task.question,
        items: task.context,
        budget: task.budget,
        model,
        baseUrl: process.env.OLLAMA_URL,
        store,
        enabled: process.env.NOETIVUS_ENABLE_POLICY === "1",
        ast: process.env.NOETIVUS_AST === "1",
      }),
      null,
      2,
    ),
  );
} finally {
  store.close();
}
