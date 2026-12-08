import { createHash } from "node:crypto";
import { independentManifest } from "./independent-validation.js";
export function datasetProvenance(training, holdout) {
  const manifest = independentManifest(training, holdout);
  const entries = [
    ...training.map((t) => ["training", t]),
    ...holdout.map((t) => ["holdout", t]),
  ].map(([split, t]) => ({
    split,
    id: t.id,
    repository: t.repository,
    commit: t.commit,
    sha256: createHash("sha256").update(JSON.stringify(t)).digest("hex"),
  }));
  return {
    manifest,
    entries,
    distinctRepositories: new Set(
      entries.map((e) => e.repository.toLowerCase()),
    ).size,
    taskCount: entries.length,
  };
}
