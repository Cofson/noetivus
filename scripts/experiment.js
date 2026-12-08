import { readFileSync } from "node:fs";
import { validateDataset } from "../src/dataset-validation.js";
import { discoverOllama } from "../src/discovery.js";
import { verifiedBenchmark } from "../src/verified-benchmark.js";
import { adaptiveRetry } from "../src/adaptive-retry.js";
import { modelKey } from "../src/model-policy.js";
import { createHash } from "node:crypto";

const [file, model, strategy = "file"] = process.argv.slice(2);
if (
  !file ||
  !model ||
  !["file", "chunk"].includes(strategy) ||
  process.env.NOETIVUS_ALLOW_DOCKER !== "1"
) {
  throw new Error(
    "Usage: NOETIVUS_ALLOW_DOCKER=1 node scripts/experiment.js DATASET MODEL [file|chunk]",
  );
}
const raw = readFileSync(file);
const tasks = validateDataset(JSON.parse(raw));
const baseUrl = process.env.OLLAMA_URL;
const found = (await discoverOllama({ baseUrl })).find(
  (m) => m.model === model,
);
if (!found || !found.version || found.version === "unknown")
  throw new Error("Model unavailable");
const identity = { ...found, agent: "noetivus-local", agent_version: "1" };
const repeats = Number(process.env.NOETIVUS_REPEATS || 2);
const maxAttempts = Number(process.env.NOETIVUS_ATTEMPTS || 4);
const retryTokenBudget = Number(process.env.NOETIVUS_RETRY_BUDGET || 4096);
const mismatchRecovery = process.env.NOETIVUS_MISMATCH_RECOVERY || "default";
if (!["default", "full"].includes(mismatchRecovery))
  throw Error("Invalid mismatch recovery");
const report = await verifiedBenchmark(tasks, {
  mismatchRecovery,
  model,
  baseUrl,
  repeats,
  maxAttempts,
  retryTokenBudget,
  ast: false,
  execute: adaptiveRetry,
  store: {
    get: (key) => (modelKey(key) === modelKey(identity) ? strategy : null),
  },
});
if (
  report.pairs.some((p) =>
    [p.baseline, p.candidate].some((a) => a.modelVersion !== identity.version),
  )
) {
  throw new Error("Model digest changed");
}
console.log(
  JSON.stringify(
    {
      identity,
      strategy,
      mismatchRecovery,
      datasetSha256: createHash("sha256").update(raw).digest("hex"),
      distinctTasks: tasks.length,
      maxAttempts,
      retryTokenBudget,
      report,
    },
    null,
    2,
  ),
);
