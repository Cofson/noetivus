export function evaluatePairs(
  pairs,
  { minPairs = 20, maxQualityLoss = 0 } = {},
) {
  if (
    !Number.isSafeInteger(minPairs) ||
    minPairs < 1 ||
    !Number.isFinite(maxQualityLoss) ||
    maxQualityLoss < 0 ||
    maxQualityLoss > 1
  )
    throw Error("Invalid benchmark policy");
  const ids = new Set();
  let baseline = 0,
    candidate = 0,
    bq = 0,
    cq = 0;
  for (const p of pairs) {
    if (typeof p.id !== "string" || ids.has(p.id))
      throw Error("Invalid pair ID");
    ids.add(p.id);
    for (const r of [p.baseline, p.candidate])
      if (
        !Number.isSafeInteger(r.cost_micros) ||
        r.cost_micros < 0 ||
        typeof r.passed !== "boolean"
      )
        throw Error("Invalid benchmark");
    baseline += p.baseline.cost_micros;
    candidate += p.candidate.cost_micros;
    bq += +p.baseline.passed;
    cq += +p.candidate.passed;
  }
  if (!Number.isSafeInteger(baseline) || !Number.isSafeInteger(candidate))
    throw Error("Benchmark cost overflow");
  return {
    n: pairs.length,
    baseline,
    candidate,
    baselinePassed: bq,
    candidatePassed: cq,
    eligible:
      pairs.length >= minPairs &&
      bq > 0 &&
      cq > 0 &&
      cq >= bq - maxQualityLoss * pairs.length &&
      candidate / cq < baseline / bq,
  };
}
