export function fingerprint(runs) {
  if (!runs.length) throw Error("Empty sample");
  const avg = (k) => runs.reduce((s, r) => s + r[k], 0) / runs.length;
  return {
    n: runs.length,
    tokens: avg("input_tokens") + avg("output_tokens"),
    duration: avg("duration_ms"),
    success: runs.filter((r) => r.success && r.verified).length / runs.length,
  };
}
export function drift(
  base,
  next,
  { minSamples = 20, relative = 0.2, successDelta = 0.1 } = {},
) {
  if (Math.min(base.n, next.n) < minSamples) return { status: "insufficient" };
  const changed = ["tokens", "duration"].filter(
    (k) => Math.abs(next[k] - base[k]) > relative * Math.max(1, base[k]),
  );
  if (Math.abs(next.success - base.success) > successDelta)
    changed.push("success");
  return { status: changed.length ? "drift" : "stable", changed };
}
