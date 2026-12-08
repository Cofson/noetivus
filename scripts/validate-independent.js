import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  independentManifest,
  compareRecovery,
} from "../src/independent-validation.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const [train, holdout, ...models] = process.argv.slice(2);
if (
  !train ||
  !holdout ||
  !models.length ||
  models.length > 8 ||
  new Set(models).size !== models.length
)
  throw Error("Supply training, holdout and distinct installed models");
const manifest = independentManifest(
  JSON.parse(readFileSync(train, "utf8")),
  JSON.parse(readFileSync(holdout, "utf8")),
);
const dir = mkdtempSync(join(tmpdir(), "noetivus-validation-"));
const results = [];
try {
  for (const [i, model] of models.entries()) {
    const db = join(dir, i + ".sqlite");
    const run = (file, mode) => {
      const env = {
        ...process.env,
        NOETIVUS_RECOVERY_MODE: mode,
        NOETIVUS_LEARNING_DB: db,
      };
      delete env.NOETIVUS_RECOVERY_DB;
      const r = spawnSync(
        process.execPath,
        ["scripts/benchmark-verified.js", file, model],
        {
          env,
          encoding: "utf8",
          timeout: 7200000,
          maxBuffer: 64 * 1024 * 1024,
        },
      );
      if (r.status !== 0)
        throw Error(
          "Benchmark failed: " +
            model +
            " " +
            mode +
            " " +
            (r.stderr ?? "").slice(0, 1000),
        );
      return JSON.parse(r.stdout);
    };
    const training = run(train, "train"),
      control = run(holdout, "off"),
      learned = run(holdout, "holdout");
    results.push({
      model,
      training,
      control,
      learned,
      comparison: compareRecovery(control, learned),
    });
    writeFileSync(
      "benchmark-independent.json",
      JSON.stringify({ manifest, results }, null, 2),
    );
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
