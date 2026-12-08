export function capabilityProfiles(tasks, report) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const groups = new Map();
  for (const pair of report.pairs) {
    const task = byId.get(pair.id);
    if (!task) throw Error("Unknown task");
    for (const arm of ["baseline", "candidate"]) {
      const run = pair[arm];
      if (
        !run.modelVersion ||
        !Number.isSafeInteger(run.tokens) ||
        run.tokens < 0
      )
        throw Error("Invalid execution");
      const key = JSON.stringify([
        run.modelVersion,
        task.task_type ?? "unknown",
        arm,
      ]);
      let g = groups.get(key);
      if (!g) {
        g = {
          version: run.modelVersion,
          taskType: task.task_type ?? "unknown",
          arm,
          tasks: new Set(),
          runs: 0,
          passed: 0,
          tokens: 0,
          inputTokens: 0,
          outputTokens: 0,
          failures: Object.create(null),
        };
        groups.set(key, g);
      }
      g.tasks.add(task.id);
      g.runs++;
      g.tokens += run.tokens;
      g.inputTokens += run.inputTokens ?? 0;
      g.outputTokens += run.outputTokens ?? 0;
      if (run.verified) g.passed++;
      else {
        const reason =
          run.verification?.reason ??
          run.verification?.results?.find((x) => !x.passed)?.reason ??
          "unknown";
        g.failures[reason] = (g.failures[reason] ?? 0) + 1;
      }
    }
  }
  return [...groups.values()].map(({ tasks, ...g }) => ({
    ...g,
    distinctTasks: tasks.size,
    successRate: g.passed / g.runs,
    tokensPerSuccess: g.passed ? g.tokens / g.passed : null,
  }));
}
