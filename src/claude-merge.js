import { recommend } from "./claude-recommendations.js";
import { compareVersions } from "./claude-report.js";

// Merge several developers' claude-report files into one team report with the
// same shape, so it prints, shares and works with --compare like any report.
// Sums are exact. Prompt-size percentiles cannot be merged exactly; they are
// message-weighted averages of the members' percentiles and are marked as
// approximate.

const sum = (xs) => xs.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
const shares = (values) => {
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, total ? v / total : 0]),
  );
};
const BUCKETS = ["input", "cacheWrite", "cachedRead", "output"];

function check(r, label) {
  if (r?.kind !== "noetivus-claude-report" || !r.totals || !r.costUsd)
    throw Error(`${label} is not a claude-report file`);
}

export function mergeReports(reports, labels = []) {
  if (!reports.length) throw Error("No reports to merge");
  reports.forEach((r, i) => check(r, labels[i] ?? `Report ${i + 1}`));
  const label = (i) => labels[i] ?? `member-${i + 1}`;
  const warnings = [];
  const versions = new Set(reports.map((r) => r.version ?? 1));
  if (versions.size > 1)
    warnings.push(
      `Members ran different report versions (${[...versions].join(", ")}); ask everyone to use the same file.`,
    );
  const asOf = new Set(reports.map((r) => r.pricing?.asOf));
  if (asOf.size > 1)
    warnings.push("Members' reports use different price tables.");
  const windows = new Set(reports.map((r) => r.window?.since ?? null));
  if (windows.size > 1)
    warnings.push(
      `Members reported different periods (${[...windows].map((w) => w ?? "all time").join(", ")}); totals mix periods.`,
    );

  const totalsKeys = new Set(reports.flatMap((r) => Object.keys(r.totals)));
  const totals = Object.fromEntries(
    [...totalsKeys].map((k) => [k, sum(reports.map((r) => r.totals[k]))]),
  );
  const tokens = Object.fromEntries(
    BUCKETS.map((k) => [k, sum(reports.map((r) => r.tokens?.[k]))]),
  );
  const costParts = Object.fromEntries(
    BUCKETS.map((k) => [k, sum(reports.map((r) => r.costUsd?.[k]))]),
  );
  const costUsd = {
    ...costParts,
    total: sum(reports.map((r) => r.costUsd.total)),
  };

  const byKey = (rows, key, init, add) => {
    const map = new Map();
    for (const row of rows) {
      const k = row[key];
      map.set(k, add(map.get(k) ?? init(row), row));
    }
    return [...map.values()];
  };
  const models = byKey(
    reports.flatMap((r) => r.models ?? []),
    "model",
    (m) => ({ model: m.model, messages: 0, costUsd: 0, priced: m.priced }),
    (a, m) => ({
      ...a,
      messages: a.messages + m.messages,
      costUsd: a.costUsd + m.costUsd,
      priced: a.priced && m.priced,
    }),
  ).sort((a, b) => b.costUsd - a.costUsd);
  const tools = byKey(
    reports.flatMap((r) => r.tools ?? []),
    "name",
    (t) => ({
      name: t.name,
      calls: 0,
      outputBytes: 0,
      maxOutputBytes: 0,
      images: 0,
      imageBytes: 0,
    }),
    (a, t) => ({
      ...a,
      calls: a.calls + t.calls,
      outputBytes: a.outputBytes + t.outputBytes,
      maxOutputBytes: Math.max(a.maxOutputBytes, t.maxOutputBytes ?? 0),
      images: a.images + (t.images ?? 0),
      imageBytes: a.imageBytes + (t.imageBytes ?? 0),
    }),
  ).sort((a, b) => b.outputBytes - a.outputBytes);

  // A field only some members' reports have (older versions) would be summed
  // over a subset and look like a team total: such fields become null.
  // Nested objects (rebuild causes) are summed field by field.
  const sumObj = (objs) => {
    const present = objs.filter((o) => o && typeof o === "object");
    if (!present.length) return null;
    const keys = new Set(present.flatMap((o) => Object.keys(o)));
    if (present.length < objs.length)
      return Object.fromEntries([...keys].map((k) => [k, null]));
    return Object.fromEntries(
      [...keys].map((k) => {
        if (!objs.every((o) => k in o)) return [k, null];
        const vals = objs.map((o) => o[k]);
        return [
          k,
          vals.every((v) => v && typeof v === "object")
            ? sumObj(vals)
            : sum(vals),
        ];
      }),
    );
  };
  // Claude Code versions: range over members; null if any member lacks them.
  const ccs = reports.map((r) => r.analysis?.claudeCode);
  const claudeCode = ccs.every(Boolean)
    ? (() => {
        const vs = ccs
          .flatMap((c) => [c.minVersion, c.maxVersion])
          .filter(Boolean);
        vs.sort(compareVersions);
        return {
          minVersion: vs[0] ?? null,
          maxVersion: vs.at(-1) ?? null,
          sessions: sum(ccs.map((c) => c.sessions)),
          unknownVersion: sum(ccs.map((c) => c.unknownVersion)),
          withIdleCompaction: sum(ccs.map((c) => c.withIdleCompaction)),
          features: ccs[0].features,
        };
      })()
    : null;
  const weighted = (q) => {
    const parts = reports.filter(
      (r) =>
        Number.isFinite(r.analysis?.promptTokens?.[q]) && r.totals.messages,
    );
    const n = sum(parts.map((r) => r.totals.messages));
    return n
      ? Math.round(
          sum(
            parts.map((r) => r.analysis.promptTokens[q] * r.totals.messages),
          ) / n,
        )
      : null;
  };
  const maxes = reports
    .map((r) => r.analysis?.promptTokens?.max)
    .filter(Number.isFinite);
  const analysis = {
    promptTokens: {
      p50: weighted("p50"),
      p90: weighted("p90"),
      max: maxes.length ? Math.max(...maxes) : null,
      over150k: sum(reports.map((r) => r.analysis?.promptTokens?.over150k)),
      approximate: true,
    },
    cacheRebuilds: sumObj(reports.map((r) => r.analysis?.cacheRebuilds)),
    compactions: sumObj(reports.map((r) => r.analysis?.compactions)),
    premiumModel: sumObj(reports.map((r) => r.analysis?.premiumModel)),
    claudeCode,
    cacheTtlWhatIf: sumObj(reports.map((r) => r.analysis?.cacheTtlWhatIf)),
  };

  const reported = reports.filter((r) => r.reportedCostUsd != null);
  const merged = {
    kind: "noetivus-claude-report",
    version: Math.max(...versions),
    pricing: reports[0].pricing,
    window: { since: windows.size === 1 ? [...windows][0] : null },
    team: { members: reports.length },
    totals,
    tokens,
    costUsd,
    reportedCostUsd: reported.length
      ? sum(reported.map((r) => r.reportedCostUsd))
      : null,
    reportedComparableUsd: reported.length
      ? sum(reported.map((r) => r.reportedComparableUsd))
      : null,
    reconciliation: reports.flatMap((r, i) =>
      (r.reconciliation ?? []).map((x) => ({ member: label(i), ...x })),
    ),
    tokenShare: shares(tokens),
    costShare: shares(costParts),
    models,
    tools,
    reads: sumObj(reports.map((r) => r.reads)),
    subagents: sumObj(reports.map((r) => r.subagents)),
    analysis,
    // Team-level cost check: gaps of opposite sign cancel in a sum, so the
    // check is reported per member only.
    reportedCostUsd_note:
      "Team sums of Claude Code's own figure hide opposite gaps; see members[].costCheckPct.",
    topSessions: reports
      .flatMap((r, i) =>
        (r.topSessions ?? []).map((s) => ({ member: label(i), ...s })),
      )
      .sort((a, b) => b.costUsd - a.costUsd)
      .slice(0, 10),
    signals: [],
    note: reports[0].note,
    warnings,
  };
  merged.recommendations = recommend(merged);
  merged.members = reports.map((r, i) => ({
    member: label(i),
    sessions: r.totals.sessions,
    messages: r.totals.messages,
    costUsd: r.costUsd.total,
    share: costUsd.total ? r.costUsd.total / costUsd.total : 0,
    idleRebuildAvoidableUsd: r.analysis?.cacheRebuilds?.avoidableUsd ?? 0,
    costCheckPct:
      r.reportedCostUsd && r.reportedComparableUsd != null
        ? ((r.reportedComparableUsd - r.reportedCostUsd) / r.reportedCostUsd) *
          100
        : null,
    recommendations: (r.recommendations ?? []).map((x) => x.id),
  }));
  return merged;
}
