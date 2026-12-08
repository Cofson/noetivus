import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
const [train, holdout, ...models] = process.argv.slice(2);
if (
  !train ||
  !holdout ||
  !models.length ||
  models.length > 8 ||
  new Set(models).size !== models.length ||
  process.env.NOETIVUS_ALLOW_DOCKER !== "1"
)
  throw Error(
    "Supply policy training/holdout datasets, distinct models and explicit Docker opt-in",
  );
const dir = mkdtempSync(resolve("validation-"));
const env = {
  ...process.env,
  NOETIVUS_POLICY_DB: join(dir, "policy.sqlite"),
  NOETIVUS_AST: "0",
  NOETIVUS_RECOVERY_MODE: "off",
  NOETIVUS_ATTEMPTS: "4",
  NOETIVUS_REPEATS: "2",
  NOETIVUS_RETRY_BUDGET: "4096",
  OLLAMA_TIMEOUT_MS: "600000",
};
delete env.NOETIVUS_RECOVERY_DB;
delete env.NOETIVUS_LEARNING_DB;
const summary = { directory: dir, steps: [], complete: false };
const save = () =>
  writeFileSync(join(dir, "summary.json"), JSON.stringify(summary, null, 2));
function run(name, args, json = false, extra = {}) {
  console.error("Running " + name);
  const r = spawnSync(process.execPath, args, {
    env: { ...env, ...extra },
    encoding: "utf8",
    timeout: 10800000,
    maxBuffer: 64 * 1024 * 1024,
  });
  writeFileSync(join(dir, name + ".stdout"), r.stdout ?? "");
  writeFileSync(join(dir, name + ".stderr"), r.stderr ?? "");
  let data = null;
  try {
    if (json) data = JSON.parse(r.stdout);
  } catch {}
  const ok = r.status === 0 && !r.error && (!json || data !== null);
  summary.steps.push({
    name,
    ok,
    status: r.status,
    error: r.error?.message ?? null,
  });
  save();
  if (!ok) throw Error(name + " failed; inspect " + dir);
  return data;
}
run("unit-tests", ["--test"]);
run("dependency-audit", ["scripts/audit-dependencies.js"], true);
const smoke = run(
  "sandbox",
  ["scripts/verify-code.js", "examples/verification-job.json"],
  true,
);
if (!smoke.verified) throw Error("Sandbox smoke failed");
for (const [i, model] of models.entries()) {
  const policy = run(
    "policy-" + i,
    ["scripts/evaluate-strategies.js", train, holdout, model],
    true,
  );
  summary.steps.at(-1).model = model;
  summary.steps.at(-1).selected = policy.selected ?? null;
  save();
  const report = run(
    "holdout-" + i,
    ["scripts/benchmark-verified.js", "examples/upstream-holdout.json", model],
    true,
  );
  summary.steps.at(-1).model = model;
  summary.steps.at(-1).qualityGate = report.qualityGate;
  summary.steps.at(-1).policyApplied = report.policyApplied;
  summary.steps.at(-1).tokenReduction = report.tokenReduction;
  save();
}
summary.complete = true;
save();
console.log(JSON.stringify(summary, null, 2));
