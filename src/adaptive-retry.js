import { verifiedExecution } from "./verified-execution.js";
export function failureCategory(run) {
  if (
    run.verification?.reason === "syntax-error" ||
    run.verification?.reason === "invalid-source"
  )
    return run.verification.reason;
  const failure = run.verification?.results?.find((r) => !r.passed);
  return failure?.cleanup === true &&
    ["output-mismatch", "runtime-error"].includes(failure.reason)
    ? failure.reason
    : null;
}
const repair = {
  "runtime-error":
    "Ensure solution is defined and synchronous, and does not throw for valid inputs.",
  "syntax-error":
    "Return valid standalone JavaScript, without imports, exports or prose.",
  "invalid-source": "Return a nonempty standalone JavaScript function only.",
  "output-mismatch":
    "Check the function parameter order, exact return type, boundary conditions and business rules. Do not invent additional requirements.",
};
export async function adaptiveRetry(
  task,
  {
    execute = verifiedExecution,
    maxAttempts = 2,
    enabled = false,
    generationOptions = {},
    retryTokenBudget = 4096,
    recoveryRecommend,
    ...options
  } = {},
) {
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 4)
    throw Error("Invalid attempt limit");
  if (!Number.isSafeInteger(retryTokenBudget) || retryTokenBudget < 0)
    throw Error("Invalid retry budget");
  const attempts = [],
    skippedStages = [];
  let version,
    preferred = null,
    stopReason = "attempt-limit";
  for (let i = 0; i < maxAttempts; i++) {
    const previous = attempts.at(-1),
      reason = previous && failureCategory(previous);
    if (previous && !reason) {
      stopReason = "unclassified-or-infrastructure";
      break;
    }
    if (i === 1 && enabled && recoveryRecommend)
      preferred = recoveryRecommend({
        model: options.model,
        version,
        mode: "candidate",
        task,
        category: reason,
      });
    if (
      i === 1 &&
      enabled &&
      options.mismatchRecovery === "full" &&
      reason === "output-mismatch" &&
      maxAttempts >= 2 &&
      !preferred
    )
      preferred = "full";
    const stages =
      preferred === "full"
        ? ["initial", "full"]
        : preferred === "expand"
          ? ["initial", "expand", "full"]
          : ["initial", "repair", "expand", "full"];
    let stage = stages[i];
    if (!stage) break;
    if (enabled && i === maxAttempts - 1 && i >= 2) stage = "full";
    const question =
      stage === "full"
        ? task.question
        : i
          ? task.question +
            "\n" +
            repair[reason] +
            (stage === "full"
              ? "\nRe-evaluate the complete supplied context before implementing."
              : "")
          : task.question;
    // Conservative estimate, not a provider-enforced total token cap.
    const spent = attempts.slice(1).reduce((s, a) => s + a.tokens, 0);
    const estimate =
      stage === "full" || stage === "expand" || !enabled
        ? Math.ceil(
            (question.length +
              (task.context ?? []).reduce(
                (s, x) => s + x.text.length + x.path.length,
                0,
              )) /
              3,
          ) + 640
        : (previous?.inputTokens ?? 0) + 640;
    if (i && spent + estimate > retryTokenBudget) {
      stopReason = "retry-budget-estimate";
      break;
    }
    const run = await execute(
      { ...task, question },
      {
        ...options,
        enabled: enabled && stage !== "full",
        recoveryStage: stage,
        expectedVersion: version,
        previousPromptHashes: attempts.map((a) => a.promptHash).filter(Boolean),
        generationOptions: {
          ...generationOptions,
          temperature: 0,
          seed: stage === "full" ? 42 : 42 + i,
          ...(i && stage !== "full" ? { num_predict: 512 } : {}),
        },
      },
    );
    if (version && run.modelVersion !== version)
      throw Error("Model changed between attempts");
    if (run.skipped) {
      if (!attempts.length) throw Error("Initial execution cannot be skipped");
      skippedStages.push(stage);
      continue;
    }
    version = run.modelVersion;
    attempts.push({
      ...run,
      recoveryStage: stage,
      failureCategory: run.verified ? null : failureCategory(run),
    });
    if (run.verified) {
      stopReason = "verified";
      break;
    }
    if (
      i &&
      attempts.slice(1).reduce((s, a) => s + a.tokens, 0) >= retryTokenBudget
    ) {
      stopReason = "retry-budget-spent";
      break;
    }
  }
  const last = attempts.at(-1),
    sum = (k) => attempts.reduce((s, a) => s + a[k], 0);
  return {
    ...last,
    preferredRecovery: preferred,
    skippedStages,
    inputTokens: sum("inputTokens"),
    outputTokens: sum("outputTokens"),
    tokens: sum("tokens"),
    durationMs: sum("durationMs"),
    missingEvidence: [
      ...new Set(attempts.flatMap((a) => a.missingEvidence ?? [])),
    ],
    contextReduced: attempts.some((a) => a.contextReduced),
    strategy: attempts[0].strategy,
    fallback: attempts[0].fallback,
    fullContextRetry:
      enabled && attempts.some((a) => a.recoveryStage === "full"),
    retryTokens: attempts.slice(1).reduce((s, a) => s + a.tokens, 0),
    stopReason,
    attempts,
    recoveryDiagnostics: attempts.map((a) => ({
      stage: a.recoveryStage,
      category: a.failureCategory,
      failedCase:
        a.verification?.results?.find((x) => !x.passed)?.index ?? null,
      tokens: a.tokens,
      verified: a.verified,
    })),
  };
}
