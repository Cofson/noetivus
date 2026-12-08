import { adaptiveRetry } from "./adaptive-retry.js";
export async function functionalRuntime(
  task,
  { registry, execute = adaptiveRetry, ...options } = {},
) {
  if (
    !registry ||
    typeof registry.get !== "function" ||
    typeof task.task_type !== "string" ||
    !task.task_type.trim()
  )
    throw Error("Registry and task type required");
  // Resolve exact model identity inside localExecution, including digest and AST version.
  const store = { get: (identity) => registry.get(identity, task.task_type) };
  const run = await execute(task, { ...options, store, enabled: true });
  return { ...run, taskType: task.task_type };
}
