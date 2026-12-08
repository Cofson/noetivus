import { runBenchmark } from "./runner.js";
import { transition } from "./strategy.js";
export async function learningCycle({
  tasks,
  baseline,
  candidates,
  execute,
  options,
  maxCandidates = 3,
}) {
  if (!Number.isSafeInteger(maxCandidates) || maxCandidates < 0)
    throw Error("Invalid budget");
  const results = [];
  for (const candidate of candidates.slice(0, maxCandidates)) {
    if (candidate.state !== "draft") throw Error("Expected draft");
    const evidence = await runBenchmark(tasks, {
      baseline,
      candidate,
      execute,
      options,
    });
    results.push({
      strategy: evidence.result.eligible
        ? transition(candidate, "validated", evidence.result)
        : candidate,
      evidence,
    });
  }
  return results;
}
