export function summarize(rows) {
  let runs = 0,
    verified = 0,
    priced = 0,
    cost = 0,
    tokens = 0;
  for (const r of rows) {
    runs += r.runs;
    verified += r.verified_successes;
    priced += r.priced_runs;
    cost += r.cost_micros ?? 0;
    tokens += r.avg_tokens * r.runs;
  }
  return {
    runs,
    verified,
    priced,
    known_cost_micros: cost,
    avg_tokens: runs ? tokens / runs : null,
    cost_per_verified_success_micros:
      runs && priced === runs && verified ? cost / verified : null,
  };
}
