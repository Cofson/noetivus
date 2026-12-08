import { validationManifest } from "./validation-manifest.js";
import { chooseValidatedStrategy } from "./strategy-evidence.js";
export async function adaptiveCycle({
  training,
  holdout,
  strategies,
  evaluate,
  maxCandidates = 3,
}) {
  if (
    !training.length ||
    !holdout.length ||
    !Number.isSafeInteger(maxCandidates) ||
    maxCandidates < 1
  )
    throw Error("Invalid evaluation budget");
  const ids = new Set(training.map((t) => t.id));
  if (holdout.some((t) => ids.has(t.id))) throw Error("Overlapping datasets");
  validationManifest(training, holdout);
  if (new Set(strategies.map((s) => s.id)).size !== strategies.length)
    throw Error("Duplicate strategy ID");
  const results = [];
  for (const s of strategies.slice(0, maxCandidates)) {
    results.push({ ...(await evaluate(training, s)), id: s.id });
  }
  const eligible = results
    .filter(
      (r) =>
        r.qualityGate === true && r.regressions === 0 && r.tokenReduction > 0,
    )
    .sort((a, b) => b.tokenReduction - a.tokenReduction);
  if (!eligible.length)
    return {
      selected: null,
      reason: "no-eligible-training-strategy",
      training: results,
      holdout: [],
    };
  if (
    eligible.length > 1 &&
    eligible[0].tokenReduction === eligible[1].tokenReduction
  )
    return {
      selected: null,
      reason: "training-tie",
      training: results,
      holdout: [],
    };
  const s = strategies.find((s) => s.id === eligible[0].id),
    check = [{ ...(await evaluate(holdout, s)), id: s.id }];
  const selected = chooseValidatedStrategy(results, check);
  return {
    selected,
    reason: selected ? "validated" : "holdout-rejected",
    training: results,
    holdout: check,
  };
}
