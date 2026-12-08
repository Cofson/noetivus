import { learningCycle } from "./learning.js";
export async function evolve({ baseline, budgets, tasks, execute, options }) {
  const candidates = [...new Set(budgets)]
    .filter(
      (b) => Number.isSafeInteger(b) && b > 0 && b < baseline.contextBudget,
    )
    .map((b) => ({
      ...baseline,
      id: baseline.id + ":budget:" + b,
      state: "draft",
      contextBudget: b,
    }));
  return learningCycle({ baseline, candidates, tasks, execute, options });
}
