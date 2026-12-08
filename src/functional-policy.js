import { modelKey } from "./model-policy.js";
export function assessFunctionalPolicy(
  identity,
  strategy,
  report,
  { minTasks = 20 } = {},
) {
  const key = modelKey(identity);
  if (
    !key ||
    !["file", "chunk"].includes(strategy) ||
    !Number.isSafeInteger(minTasks) ||
    minTasks < 20
  )
    throw Error("Invalid policy identity or threshold");
  const pairs = report?.pairs;
  if (!Array.isArray(pairs) || !pairs.length)
    throw Error("Missing benchmark pairs");
  const ids = new Set(),
    seen = new Set();
  let baseline = 0,
    candidate = 0,
    regressions = 0,
    failures = 0,
    applied = 0;
  for (const p of pairs) {
    if (
      typeof p.id !== "string" ||
      !p.id ||
      !Number.isSafeInteger(p.repeat) ||
      p.repeat < 0
    )
      throw Error("Invalid pair");
    const k = JSON.stringify([p.id, p.repeat]);
    if (seen.has(k)) throw Error("Duplicate pair");
    seen.add(k);
    ids.add(p.id);
    for (const a of [p.baseline, p.candidate]) {
      if (
        a?.modelVersion !== identity.version ||
        !Number.isSafeInteger(a.tokens) ||
        a.tokens <= 0 ||
        typeof a.verified !== "boolean" ||
        !Array.isArray(a.missingEvidence)
      )
        throw Error("Invalid run evidence");
      if (!a.verified || a.missingEvidence.length) failures++;
    }
    if (p.baseline.strategy !== "baseline" || p.candidate.strategy !== strategy)
      throw Error("Strategy mismatch");
    baseline += p.baseline.tokens;
    candidate += p.candidate.tokens;
    if (p.baseline.verified && !p.candidate.verified) regressions++;
    if (p.candidate.contextReduced === true && p.candidate.fallback === false)
      applied++;
  }
  const reason = regressions
    ? "regression"
    : failures
      ? "quality-failure"
      : candidate >= baseline
        ? "no-savings"
        : !applied
          ? "not-applied"
          : ids.size < minTasks
            ? "insufficient-evidence"
            : "eligible";
  return {
    key,
    strategy,
    state: reason === "eligible" ? "eligible" : "blocked",
    reason,
    distinctTasks: ids.size,
    pairs: pairs.length,
    baselineTokens: baseline,
    candidateTokens: candidate,
    regressions,
    failures,
  };
}
export function functionalStrategy(identity, record) {
  const key = modelKey(identity);
  return key &&
    record?.key === key &&
    record.state === "eligible" &&
    record.reason === "eligible" &&
    ["file", "chunk"].includes(record.strategy)
    ? record.strategy
    : "baseline";
}
