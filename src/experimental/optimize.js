import { selectContext } from "../context.js";
import { chooseStrategy } from "./policy.js";
export function optimizeExecution({
  items,
  runId,
  baseline,
  candidate,
  enabled = false,
  canaryPercent = 0,
}) {
  const strategy = chooseStrategy({
    runId,
    baseline,
    candidate,
    enabled,
    canaryPercent,
  });
  const result = selectContext(items, strategy.contextBudget);
  return { strategyId: strategy.id, ...result };
}
