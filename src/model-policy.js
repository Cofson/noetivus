export function modelKey(m) {
  for (const k of ["provider", "model", "version", "agent", "agent_version"])
    if (typeof m[k] !== "string" || !m[k] || m[k] === "unknown") return null;
  return JSON.stringify([
    m.provider,
    m.model,
    m.version,
    m.agent,
    m.agent_version,
  ]);
}
export function modelStrategy(model, records, baseline) {
  const key = modelKey(model);
  if (!key) return baseline;
  return (
    records.find(
      (r) => r.key === key && r.state === "active" && r.qualityGate === true,
    )?.strategy ?? baseline
  );
}
