export function validateDataset(tasks) {
  if (!Array.isArray(tasks) || !tasks.length || tasks.length > 100)
    throw Error("Invalid dataset");
  const ids = new Set();
  for (const t of tasks) {
    if (
      typeof t.id !== "string" ||
      !t.id ||
      ids.has(t.id) ||
      typeof t.question !== "string" ||
      !t.question.trim() ||
      !Array.isArray(t.context) ||
      !Number.isSafeInteger(t.budget) ||
      t.budget < 0 ||
      !Array.isArray(t.cases) ||
      !t.cases.length
    )
      throw Error("Invalid task");
    ids.add(t.id);
    const contextIds = new Set();
    for (const x of t.context) {
      if (
        typeof x.id !== "string" ||
        contextIds.has(x.id) ||
        typeof x.path !== "string" ||
        typeof x.text !== "string"
      )
        throw Error("Invalid context");
      contextIds.add(x.id);
    }
    for (const x of t.context)
      for (const d of x.dependencies ?? [])
        if (!contextIds.has(d)) throw Error("Missing dependency");
    for (const id of t.evidenceIds ?? [])
      if (!contextIds.has(id)) throw Error("Missing evidence");
    const cases = new Map();
    for (const c of t.cases) {
      if (!Array.isArray(c.args) || !Object.hasOwn(c, "expected"))
        throw Error("Invalid case");
      const k = JSON.stringify(c.args),
        v = JSON.stringify(c.expected);
      if (cases.has(k) && cases.get(k) !== v) throw Error("Conflicting cases");
      cases.set(k, v);
    }
  }
  return tasks;
}
