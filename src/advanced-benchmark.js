import { performance } from "node:perf_hooks";
import { ollamaGenerate } from "./providers.js";
import { selectContext } from "./context.js";
import { rankContext } from "./relevance.js";
export async function advancedBenchmark(
  tasks,
  { model, baseUrl, generate = ollamaGenerate, verify, budgetRatio = 0.5 } = {},
) {
  if (
    !model ||
    !tasks.length ||
    typeof verify !== "function" ||
    !(budgetRatio > 0 && budgetRatio <= 1)
  )
    throw Error("Invalid benchmark options");
  const pairs = [];
  for (const t of tasks) {
    const start = performance.now(),
      ranked = rankContext(t.question, t.context),
      budget = Math.floor(
        ranked.reduce((s, i) => s + i.tokens, 0) * budgetRatio,
      ),
      selected = selectContext(ranked, budget),
      optimizerMs = performance.now() - start;
    const run = async (items) => {
      const started = performance.now();
      const r = await generate({
        model,
        baseUrl,
        prompt: [t.question, ...items.map((i) => i.id + "\n" + i.text)].join(
          "\n\n",
        ),
      });
      const input = r.prompt_eval_count,
        output = r.eval_count;
      if (
        !Number.isSafeInteger(input) ||
        input < 0 ||
        !Number.isSafeInteger(output) ||
        output < 0
      )
        throw Error("Invalid token counts");
      return {
        input,
        output,
        tokens: input + output,
        ms: performance.now() - started,
        passed: await verify(t, r.response),
      };
    };
    let baseline, candidate;
    if (pairs.length % 2) {
      candidate = await run(selected.items);
      baseline = await run(t.context);
    } else {
      baseline = await run(t.context);
      candidate = await run(selected.items);
    }
    pairs.push({
      id: t.id,
      level: t.level,
      baseline,
      candidate,
      optimizerMs,
      dropped: selected.dropped,
    });
  }
  const total = (k) => pairs.reduce((s, p) => s + p[k].tokens, 0),
    baselineTokens = total("baseline"),
    candidateTokens = total("candidate"),
    baselinePassed = pairs.filter((p) => p.baseline.passed).length,
    candidatePassed = pairs.filter((p) => p.candidate.passed).length,
    regressions = pairs.filter(
      (p) => p.baseline.passed && !p.candidate.passed,
    ).length;
  return {
    model,
    budgetRatio,
    pairs,
    baselineTokens,
    candidateTokens,
    baselinePassed,
    candidatePassed,
    regressions,
    tokenReduction: baselineTokens
      ? 1 - candidateTokens / baselineTokens
      : null,
    optimizerModelTokens: 0,
    optimizerMs: pairs.reduce((s, p) => s + p.optimizerMs, 0),
    qualityGate:
      baselinePassed === tasks.length && candidatePassed === tasks.length,
  };
}
