export function transition(strategy, next, evidence = {}) {
  const allowed = {
    draft: ["validated"],
    validated: ["canary"],
    canary: ["active", "rejected"],
    active: ["retired"],
    rejected: [],
    retired: [],
  };
  if (
    !Object.hasOwn(allowed, strategy.state) ||
    !allowed[strategy.state].includes(next)
  )
    throw Error("Invalid transition");
  if (next === "validated" && evidence.eligible !== true)
    throw Error("Benchmark gate failed");
  if (next === "active" && evidence.canaryPassed !== true)
    throw Error("Canary gate failed");
  return { ...strategy, state: next };
}
