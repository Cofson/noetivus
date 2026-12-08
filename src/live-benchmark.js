import { ollamaGenerate } from "./providers.js";
export async function measure(
  tasks,
  { model, baseUrl, generate = ollamaGenerate } = {},
) {
  if (!Array.isArray(tasks) || !tasks.length) throw Error("Tasks required");
  const ids = new Set();
  const pairs = [];
  for (const t of tasks) {
    if (
      typeof t.id !== "string" ||
      ids.has(t.id) ||
      typeof t.expected !== "string" ||
      !t.expected.trim() ||
      typeof t.baseline !== "string" ||
      typeof t.candidate !== "string"
    )
      throw Error("Invalid task");
    ids.add(t.id);
    const run = async (prompt) => {
      const r = await generate({ model, baseUrl, prompt });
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
        tokens: input + output,
        passed:
          typeof r.response === "string" &&
          r.response.trim() === t.expected.trim(),
      };
    };
    pairs.push({
      id: t.id,
      baseline: await run(t.baseline),
      candidate: await run(t.candidate),
    });
  }
  const sum = (k) => pairs.reduce((a, p) => a + p[k].tokens, 0);
  const passed = (k) => pairs.filter((p) => p[k].passed).length;
  const baselineTokens = sum("baseline"),
    candidateTokens = sum("candidate"),
    baselinePassed = passed("baseline"),
    candidatePassed = passed("candidate");
  return {
    qualityPreserved: baselinePassed > 0 && candidatePassed >= baselinePassed,
    tokenSavingsWithQuality:
      baselinePassed > 0 &&
      candidatePassed >= baselinePassed &&
      candidateTokens < baselineTokens,
    model,
    pairs,
    baselineTokens: sum("baseline"),
    candidateTokens: sum("candidate"),
    baselinePassed: passed("baseline"),
    candidatePassed: passed("candidate"),
    tokenReduction: sum("baseline")
      ? 1 - sum("candidate") / sum("baseline")
      : null,
  };
}
