// Select only on training evidence; independently validate on held-out tasks.
export function chooseValidatedStrategy(training, holdout) {
  const eligible = (r) =>
    r &&
    r.qualityGate === true &&
    r.regressions === 0 &&
    Number.isFinite(r.tokenReduction) &&
    r.tokenReduction > 0;
  const best = training
    .filter(eligible)
    .sort((a, b) => b.tokenReduction - a.tokenReduction)[0];
  if (!best) return null;
  const check = holdout.find((r) => r.id === best.id);
  return eligible(check) ? best.id : null;
}
