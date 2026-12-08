import { evaluatePairs } from "./benchmark.js";
export async function runBenchmark(
  tasks,
  { baseline, candidate, execute, options },
) {
  const pairs = [];
  for (const task of tasks) {
    const a = await execute(task, baseline);
    const b = await execute(task, candidate);
    pairs.push({ id: task.id, baseline: a, candidate: b });
  }
  return { pairs, result: evaluatePairs(pairs, options) };
}
