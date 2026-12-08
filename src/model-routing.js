export function recommendModel(
  profiles,
  { taskType, models, minTasks = 20, minSuccessRate = 0.95 },
) {
  if (
    !taskType ||
    !Array.isArray(models) ||
    !Number.isSafeInteger(minTasks) ||
    minTasks < 1 ||
    !Number.isFinite(minSuccessRate) ||
    minSuccessRate < 0 ||
    minSuccessRate > 1
  )
    throw Error("Invalid routing configuration");
  const candidates = [];
  for (const m of models) {
    if (
      !m.model ||
      !m.version ||
      ![m.inputPrice, m.outputPrice].every((x) => Number.isFinite(x) && x >= 0)
    )
      continue;
    const matches = profiles.filter(
      (p) =>
        p.version === m.version &&
        p.taskType === taskType &&
        p.arm === "candidate",
    );
    if (matches.length !== 1) continue;
    const p = matches[0];
    if (
      !Number.isSafeInteger(p.distinctTasks) ||
      p.distinctTasks < minTasks ||
      !Number.isSafeInteger(p.runs) ||
      p.runs < p.distinctTasks ||
      !Number.isSafeInteger(p.passed) ||
      p.passed > p.runs ||
      p.passed <= 0 ||
      p.passed / p.runs < minSuccessRate ||
      ![p.inputTokens, p.outputTokens].every(
        (x) => Number.isSafeInteger(x) && x >= 0,
      ) ||
      p.inputTokens + p.outputTokens !== p.tokens
    )
      continue;
    candidates.push({
      model: m.model,
      version: m.version,
      estimatedCostPerSuccess:
        (p.inputTokens * m.inputPrice + p.outputTokens * m.outputPrice) /
        1e6 /
        p.passed,
      distinctTasks: p.distinctTasks,
      successRate: p.passed / p.runs,
    });
  }
  candidates.sort(
    (a, b) =>
      a.estimatedCostPerSuccess - b.estimatedCostPerSuccess ||
      b.successRate - a.successRate ||
      a.model.localeCompare(b.model),
  );
  return {
    recommended: candidates[0] ?? null,
    candidates,
    reason: candidates.length ? "observed-cost" : "insufficient-evidence",
  };
}
