import { capabilityProfiles } from "../src/capability-profile.js";
import { openRecoveryLearning } from "../src/recovery-learning.js";
import { openRecoveryMemory } from "../src/recovery-memory.js";
import { validateDataset } from "../src/dataset-validation.js";
import { readFileSync } from "node:fs";
import { openPolicyStore } from "../src/local-policy-store.js";
import { adaptiveRetry } from "../src/adaptive-retry.js";
import { verifiedBenchmark } from "../src/verified-benchmark.js";
const [file, model] = process.argv.slice(2);
if (
  !file ||
  !model ||
  !process.env.NOETIVUS_POLICY_DB ||
  process.env.NOETIVUS_ALLOW_DOCKER !== "1"
)
  throw Error("Dataset, model, policy DB and explicit Docker opt-in required");
const store = openPolicyStore(process.env.NOETIVUS_POLICY_DB);
const tasks = validateDataset(JSON.parse(readFileSync(file, "utf8")));
const mode = process.env.NOETIVUS_RECOVERY_MODE ?? "off";
if (!["off", "train", "holdout"].includes(mode))
  throw Error("Invalid recovery mode");
if (mode !== "off" && !process.env.NOETIVUS_LEARNING_DB)
  throw Error("Learning DB required");
const learning =
  mode === "off"
    ? null
    : openRecoveryLearning(process.env.NOETIVUS_LEARNING_DB);
try {
  const report = await verifiedBenchmark(tasks, {
    recoveryRecommend:
      mode === "holdout" ? (x) => learning.recommend(x) : undefined,
    execute: adaptiveRetry,
    retryTokenBudget: Number(process.env.NOETIVUS_RETRY_BUDGET || 4096),
    maxAttempts: Number(process.env.NOETIVUS_ATTEMPTS || 1),
    repeats: Number(process.env.NOETIVUS_REPEATS || 1),
    model,
    store,
    baseUrl: process.env.OLLAMA_URL,
    ast: process.env.NOETIVUS_AST === "1",
  });
  if (process.env.NOETIVUS_RECOVERY_DB) {
    const memory = openRecoveryMemory(process.env.NOETIVUS_RECOVERY_DB);
    try {
      memory.record(model, report);
      report.recoveryMemory = memory.summary();
    } finally {
      memory.close();
    }
  }
  if (mode === "train") learning.record(model, tasks, report);
  report.recoveryMode = mode;
  report.capabilities = capabilityProfiles(tasks, report);
  console.log(JSON.stringify(report, null, 2));
} finally {
  learning?.close();
  store.close();
}
