import { diagnoseAnswer } from "./answer-validation.js";
import { ollamaGenerate } from "./providers.js";
import { dependencyContext } from "./dependency-context.js";
import { chunkContext } from "./chunks.js";
import { performance } from "node:perf_hooks";
// Read-only repository questions; never execute generated code on the host.
export async function repositoryBenchmark(
  tasks,
  {
    model,
    baseUrl,
    generate = ollamaGenerate,
    reverseOrder = false,
    options,
    chunking = true,
  } = {},
) {
  if (!model || !tasks.length) throw Error("Model and tasks required");
  const pairs = [];
  for (const t of tasks) {
    const start = performance.now(),
      whole = dependencyContext(t.question, t.context, t.budget),
      selected = chunking ? chunkContext(t.question, whole) : whole,
      optimizerMs = performance.now() - start;
    const run = async (items) => {
      const start = performance.now();
      const r = await generate({
        model,
        baseUrl,
        options,
        prompt: [t.question, ...items.map((i) => i.path + "\n" + i.text)].join(
          "\n\n",
        ),
      });
      if (
        ![r.prompt_eval_count, r.eval_count].every(
          (n) => Number.isSafeInteger(n) && n >= 0,
        )
      )
        throw Error("Invalid token counts");
      const validation = diagnoseAnswer(
        r.response,
        t.expected,
        t.answerType ?? "exact",
      );
      return {
        validation,
        response: typeof r.response === "string" ? r.response : null,
        input: r.prompt_eval_count,
        output: r.eval_count,
        tokens: r.prompt_eval_count + r.eval_count,
        passed: validation.passed,
        durationMs: performance.now() - start,
      };
    };
    let baseline, candidate;
    if (Boolean(pairs.length % 2) !== reverseOrder) {
      candidate = await run(selected.items);
      baseline = await run(t.context);
    } else {
      baseline = await run(t.context);
      candidate = await run(selected.items);
    }
    const missingEvidence = (t.evidenceIds || []).filter(
      (id) => !selected.items.some((i) => i.id === id),
    );
    const missingChunks = (t.evidenceChunks || []).filter(
      (e) =>
        !selected.items.some(
          (i) =>
            i.id === e.file &&
            (i.retainedChunks
              ? i.retainedChunks.includes(e.chunk)
              : i.chunks?.some((c) => c.id === e.chunk)),
        ),
    );
    missingEvidence.push(...missingChunks.map((e) => e.file + ":" + e.chunk));
    pairs.push({
      id: t.id,
      missingEvidence,
      chunkedFiles: selected.items
        .filter((i) => i.retainedChunks)
        .map((i) => i.id),
      baseline,
      candidate,
      optimizerMs,
      dropped: selected.dropped,
      fallback: selected.fallback,
      reason: selected.reason,
    });
  }
  const baselineTokens = pairs.reduce((s, p) => s + p.baseline.tokens, 0),
    candidateTokens = pairs.reduce((s, p) => s + p.candidate.tokens, 0);
  const regressions = pairs.filter(
    (p) => p.baseline.passed && !p.candidate.passed,
  ).length;
  return {
    model,
    pairs,
    baselineTokens,
    candidateTokens,
    regressions,
    baselinePassed: pairs.filter((p) => p.baseline.passed).length,
    candidatePassed: pairs.filter((p) => p.candidate.passed).length,
    tokenReduction: baselineTokens
      ? 1 - candidateTokens / baselineTokens
      : null,
    missingEvidenceCount: pairs.reduce(
      (s, p) => s + p.missingEvidence.length,
      0,
    ),
    qualityGate:
      regressions === 0 &&
      pairs.some((p) => p.baseline.passed) &&
      pairs.every((p) => !p.missingEvidence.length),
  };
}
