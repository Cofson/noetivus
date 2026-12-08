import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const [dataset, ...models] = process.argv.slice(2);
if (
  !dataset ||
  !models.length ||
  models.length > 8 ||
  new Set(models).size !== models.length
)
  throw Error("Supply dataset and 1–8 distinct installed models");
const results = [];
for (const model of models) {
  const r = spawnSync(
    process.execPath,
    ["scripts/benchmark-verified.js", dataset, model],
    { encoding: "utf8", timeout: 7200000, maxBuffer: 32 * 1024 * 1024 },
  );
  if (r.status !== 0)
    throw Error(
      "Benchmark failed for " + model + ": " + (r.stderr ?? "").slice(0, 1000),
    );
  results.push({ model, report: JSON.parse(r.stdout) });
  writeFileSync("benchmark-models.json", JSON.stringify(results, null, 2));
}
