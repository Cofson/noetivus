import { validateDataset } from "./dataset-validation.js";
import { validationManifest } from "./validation-manifest.js";
export function independentManifest(training, holdout) {
  validateDataset(training);
  validateDataset(holdout);
  const repo = (t) => {
    if (
      typeof t.repository !== "string" ||
      !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(t.repository) ||
      !/^[a-f0-9]{40}$/.test(t.commit ?? "") ||
      typeof t.sourceIssue !== "string" ||
      !t.sourceIssue.trim() ||
      typeof t.task_type !== "string" ||
      !t.task_type.trim()
    )
      throw Error("Missing source provenance");
    return t.repository.toLowerCase();
  };
  const trainRepos = new Set(training.map(repo)),
    holdoutRepos = new Set(holdout.map(repo));
  if ([...holdoutRepos].some((r) => trainRepos.has(r)))
    throw Error("Repository overlap");
  return {
    ...validationManifest(training, holdout),
    trainingRepositories: [...trainRepos],
    holdoutRepositories: [...holdoutRepos],
  };
}
export function compareRecovery(control, learned) {
  const key = (p) => JSON.stringify([p.id, p.repeat]);
  const map = new Map(control.pairs.map((p) => [key(p), p]));
  if (
    map.size !== control.pairs.length ||
    learned.pairs.length !== map.size ||
    new Set(learned.pairs.map(key)).size !== map.size
  )
    throw Error("Pair mismatch");
  let regressions = 0,
    improvements = 0,
    applied = 0;
  for (const p of learned.pairs) {
    const c = map.get(key(p));
    if (
      !c ||
      !c.candidate.modelVersion ||
      c.candidate.modelVersion !== p.candidate.modelVersion
    )
      throw Error("Model or pair mismatch");
    if (c.candidate.verified && !p.candidate.verified) regressions++;
    if (!c.candidate.verified && p.candidate.verified) improvements++;
    if (p.candidate.preferredRecovery) applied++;
  }
  return {
    regressions,
    improvements,
    recommendations: applied,
    control: control.candidate,
    learned: learned.candidate,
    tokenReduction: control.candidate.tokens
      ? 1 - learned.candidate.tokens / control.candidate.tokens
      : null,
    gate:
      applied > 0 &&
      regressions === 0 &&
      learned.missingEvidenceCount === 0 &&
      learned.candidate.passed >= control.candidate.passed &&
      learned.candidate.passed > 0 &&
      learned.candidate.tokens < control.candidate.tokens,
  };
}
