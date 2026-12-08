import { evaluatePairs } from "./benchmark.js";
export function benchmarkReport(pairs, options) {
  const r = evaluatePairs(pairs, options);
  return {
    ...r,
    costReduction: r.baseline > 0 ? 1 - r.candidate / r.baseline : null,
    baselineCostPerPass: r.baselinePassed
      ? r.baseline / r.baselinePassed
      : null,
    candidateCostPerPass: r.candidatePassed
      ? r.candidate / r.candidatePassed
      : null,
  };
}
