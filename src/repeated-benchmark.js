import { repositoryBenchmark } from "./repository-benchmark.js";
import { ollamaGenerate } from "./providers.js";
export async function repeatedBenchmark(
  tasks,
  {
    model,
    baseUrl,
    generate = ollamaGenerate,
    repeats = 3,
    warmup = true,
    chunking = true,
    options = { temperature: 0, seed: 42 },
  } = {},
) {
  if (
    !model ||
    !Array.isArray(tasks) ||
    !tasks.length ||
    !Number.isSafeInteger(repeats) ||
    repeats < 1 ||
    repeats > 10
  )
    throw Error("Invalid benchmark options");
  if (warmup)
    await generate({ model, baseUrl, options, prompt: "Reply only OK." });
  const runs = [];
  for (let i = 0; i < repeats; i++) {
    const ordered = i % 2 ? [...tasks].reverse() : tasks;
    runs.push(
      await repositoryBenchmark(ordered, {
        model,
        baseUrl,
        generate,
        options,
        chunking,
        reverseOrder: i % 2 === 1 && tasks.length % 2 === 1,
      }),
    );
  }
  const sum = (k) => runs.reduce((s, r) => s + r[k], 0);
  const median = (a) => {
    const b = [...a].sort((x, y) => x - y),
      m = Math.floor(b.length / 2);
    return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  };
  const pairs = runs.flatMap((r) => r.pairs),
    baselineTokens = sum("baselineTokens"),
    candidateTokens = sum("candidateTokens");
  return {
    model,
    repeats,
    warmup,
    chunking,
    options,
    runs,
    missingEvidenceCount: sum("missingEvidenceCount"),
    baselineTokens,
    candidateTokens,
    baselinePassed: sum("baselinePassed"),
    candidatePassed: sum("candidatePassed"),
    regressions: sum("regressions"),
    tokenReduction: baselineTokens
      ? 1 - candidateTokens / baselineTokens
      : null,
    qualityGate: runs.every((r) => r.qualityGate),
    fallbackRate: pairs.filter((p) => p.fallback).length / pairs.length,
    medianBaselineMs: median(pairs.map((p) => p.baseline.durationMs)),
    medianCandidateMs: median(pairs.map((p) => p.candidate.durationMs)),
    medianOptimizerMs: median(pairs.map((p) => p.optimizerMs)),
  };
}
