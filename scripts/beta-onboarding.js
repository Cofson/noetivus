import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { resolve, join } from "node:path";
const [model] = process.argv.slice(2);
if (!model) throw Error("Usage: node scripts/beta-onboarding.js MODEL");
const dir = mkdtempSync(resolve("beta-onboarding-"));
const run = (script, args, output) => {
  const r = spawnSync(
    process.execPath,
    ["scripts/" + script + ".js", ...args],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        NOETIVUS_POLICY_DB: join(dir, "policy.sqlite"),
        NOETIVUS_AST: "0",
        OLLAMA_TIMEOUT_MS: "600000",
      },
      timeout: 10800000,
    },
  );
  if (r.status !== 0) throw Error(script + " failed");
};
const file = (n) => join(dir, n + ".json");
run("generate-repository-benchmark", [file("repository")]);
run("generate-symbol-benchmark", [file("repository"), file("symbols")]);
run("annotate-benchmark", [file("symbols"), file("evidence")]);
run("generate-chunk-benchmark", [file("chunks")]);
run("prepare-strategy-datasets", [
  file("evidence"),
  file("chunks"),
  file("training"),
  file("holdout"),
]);
run("evaluate-strategies", [file("training"), file("holdout"), model]);
console.error(
  "Local policy database (policy saved only if gates pass): " +
    join(dir, "policy.sqlite"),
);
