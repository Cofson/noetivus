// Compare two claude-report files (for example the week before and after a
// change). Metrics are normalized per session, message and tool call because
// the amount of work differs between periods. This is descriptive: different
// tasks, models or habits in the two periods can explain any difference.

const ratio = (a, b) => (b ? a / b : null);

function metrics(r) {
  const t = r.totals;
  const total = r.costUsd.total;
  const toolBytes = (r.tools ?? []).reduce((s, x) => s + x.outputBytes, 0);
  const pm = r.analysis?.premiumModel ?? {};
  return {
    "Cost per session (USD)": ratio(total, t.sessions),
    "Cost per API message (USD)": ratio(total, t.messages),
    "Cost per tool call (USD)": ratio(total, t.toolCalls),
    "Median prompt tokens per request": r.analysis?.promptTokens?.p50 ?? null,
    "Cache writes, share of cost": r.costShare.cacheWrite,
    "Avoidable idle re-cache, share of cost": ratio(
      r.analysis?.cacheRebuilds?.avoidableUsd ?? 0,
      total,
    ),
    "Opus/Fable, share of cost": ratio(
      (pm.mainCostUsd ?? 0) + (pm.subagentCostUsd ?? 0),
      total,
    ),
    "Subagents, share of cost": ratio(r.subagents?.costUsd ?? 0, total),
    "Tool output KB per tool call": ratio(toolBytes / 1024, t.toolCalls),
    "Re-reads without edit, share of reads": ratio(
      r.reads?.repeated ?? 0,
      r.reads?.calls ?? 0,
    ),
  };
}

function check(r, label) {
  if (r?.kind !== "noetivus-claude-report" || !r.totals || !r.costUsd)
    throw Error(label + " is not a claude-report file");
}

export function compareReports(before, after) {
  check(before, "First file");
  check(after, "Second file");
  const a = metrics(before);
  const b = metrics(after);
  const rows = Object.keys(a).map((metric) => {
    const x = a[metric];
    const y = b[metric];
    const change = x != null && y != null && x !== 0 ? (y - x) / x : null;
    // Every metric here is better when lower.
    return {
      metric,
      before: x,
      after: y,
      change,
      better: change == null ? null : change < 0,
    };
  });
  const warnings = [];
  if (before.pricing?.asOf !== after.pricing?.asOf)
    warnings.push(
      `Reports use different price tables (${before.pricing?.asOf} vs ${after.pricing?.asOf}); cost changes may reflect prices, not usage.`,
    );
  for (const [label, r] of [
    ["before", before],
    ["after", after],
  ])
    if (r.totals.sessions < 5 || r.totals.messages < 200)
      warnings.push(
        `Small sample in the ${label} period (${r.totals.sessions} sessions, ${r.totals.messages} messages); differences may be noise.`,
      );
  warnings.push(
    "Different tasks in the two periods can explain differences. Lower cost only counts if the work still got done: check that with the person, not only the numbers.",
  );
  const unit = rows.slice(0, 2);
  const verdict = unit.every((r) => r.better === true)
    ? "Lower cost per session and per message in the second period."
    : unit.every((r) => r.better === false)
      ? "Higher cost per session and per message in the second period."
      : "Mixed: cost per session and per message moved in different directions.";
  const ids = (r) => new Set((r.recommendations ?? []).map((x) => x.id));
  const was = ids(before);
  const now = ids(after);
  return {
    kind: "noetivus-claude-compare",
    before: {
      since: before.window?.since ?? null,
      sessions: before.totals.sessions,
      messages: before.totals.messages,
      costUsd: before.costUsd.total,
    },
    after: {
      since: after.window?.since ?? null,
      sessions: after.totals.sessions,
      messages: after.totals.messages,
      costUsd: after.costUsd.total,
    },
    rows,
    verdict,
    recommendations: {
      resolved: [...was].filter((x) => !now.has(x)),
      remaining: [...now].filter((x) => was.has(x)),
      new: [...now].filter((x) => !was.has(x)),
    },
    warnings,
  };
}
