import { dependencyContext } from "./dependency-context.js";
export function prepareAgentPrompt(task, { enabled = false } = {}) {
  if (
    typeof task.question !== "string" ||
    !task.question.trim() ||
    !Array.isArray(task.context) ||
    !Number.isSafeInteger(task.budget) ||
    task.budget < 0
  )
    throw Error("Invalid task");
  const ids = new Set();
  for (const i of task.context) {
    if (
      typeof i.id !== "string" ||
      ids.has(i.id) ||
      typeof i.path !== "string" ||
      typeof i.text !== "string" ||
      !Number.isSafeInteger(i.tokens) ||
      i.tokens < 0
    )
      throw Error("Invalid context");
    ids.add(i.id);
  }
  for (const i of task.context)
    for (const d of i.dependencies ?? [])
      if (!ids.has(d)) throw Error("Missing dependency");
  for (const id of task.evidenceIds ?? [])
    if (!ids.has(id)) throw Error("Unknown evidence");
  const selected = enabled
    ? dependencyContext(task.question, task.context, task.budget)
    : { items: task.context, fallback: true, reason: "disabled" };
  const missing = (task.evidenceIds ?? []).some(
    (id) => !selected.items.some((i) => i.id === id),
  );
  const items = missing ? task.context : selected.items;
  return {
    prompt: [task.question, ...items.map((i) => i.path + "\n" + i.text)].join(
      "\n\n",
    ),
    retainedIds: items.map((i) => i.id),
    fallback: missing || selected.fallback,
    reason: missing ? "missing-evidence" : selected.reason,
    estimatedContextTokens: items.reduce((s, i) => s + i.tokens, 0),
  };
}
