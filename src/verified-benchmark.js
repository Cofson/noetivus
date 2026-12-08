import { verifiedExecution } from "./verified-execution.js";
export async function verifiedBenchmark(
  tasks,
  { execute = verifiedExecution, repeats = 1, ...options } = {},
) {
  if (!Array.isArray(tasks) || !tasks.length || tasks.length > 100)
    throw Error("Invalid tasks");
  if (!Number.isSafeInteger(repeats) || repeats < 1 || repeats > 5)
    throw Error("Invalid repeats");
  const pairs = [];
  let observedVersion = null;
  for (let repeat = 0; repeat < repeats; repeat++)
    for (const [i, t] of tasks.entries()) {
      const run = (enabled) => execute(t, { ...options, enabled });
      let baseline, candidate;
      if ((i + repeat) % 2) {
        candidate = await run(true);
        baseline = await run(false);
      } else {
        baseline = await run(false);
        candidate = await run(true);
      }
      if (
        baseline.modelVersion &&
        candidate.modelVersion !== baseline.modelVersion
      )
        throw Error("Model changed between arms");
      for (const run of [baseline, candidate])
        if (run.modelVersion) {
          if (observedVersion && run.modelVersion !== observedVersion)
            throw Error("Model changed across benchmark");
          observedVersion = run.modelVersion;
        }
      pairs.push({ id: t.id, repeat, baseline, candidate });
    }
  const summarize = (key) => {
    const runs = pairs.map((p) => p[key]),
      tokens = runs.reduce((s, r) => s + r.tokens, 0),
      passed = runs.filter((r) => r.verified).length;
    return {
      tokens,
      passed,
      tokensPerVerifiedSuccess: passed ? tokens / passed : null,
    };
  };
  const baseline = summarize("baseline"),
    candidate = summarize("candidate");
  const regressions = pairs.filter(
    (p) => p.baseline.verified && !p.candidate.verified,
  ).length;
  const missingEvidenceCount = pairs.reduce(
    (s, p) =>
      s +
      (p.candidate.missingEvidence ?? []).length +
      (p.baseline.missingEvidence ?? []).length,
    0,
  );
  return {
    repeats,
    pairs,
    baseline,
    candidate,
    regressions,
    missingEvidenceCount,
    tokenReduction: baseline.tokens
      ? 1 - candidate.tokens / baseline.tokens
      : null,
    qualityGate:
      baseline.passed === pairs.length &&
      candidate.passed === pairs.length &&
      regressions === 0 &&
      missingEvidenceCount === 0,
    relativeQualityGate:
      regressions === 0 &&
      missingEvidenceCount === 0 &&
      candidate.passed >= baseline.passed &&
      candidate.passed > 0,
    policyApplied: pairs.some(
      (p) =>
        ["file", "chunk"].includes(p.candidate.strategy) &&
        p.candidate.fallback === false &&
        p.candidate.contextReduced === true,
    ),
  };
}
