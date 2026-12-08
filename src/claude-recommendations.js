// Turn a claude-report into concrete, testable recommendations.
// Estimates are upper bounds from re-pricing observed usage. They assume the
// change does not alter token usage or quality, which must be checked with a
// before/after comparison (claude-report --compare).

const pct = (x) => Math.round(x * 100) + "%";
const usd = (v) => "$" + v.toFixed(2);

export function recommend(report) {
  const total = report.costUsd?.total ?? 0;
  const a = report.analysis;
  if (!total || !a) return [];
  const out = [];

  const pm = a.premiumModel;
  if (pm.subagentCostUsd / total >= 0.05 && pm.subagentSavingsIfSonnetUsd > 0)
    out.push({
      id: "subagent-model",
      title: "Run subagents on a cheaper model",
      evidence: `Subagents on Opus/Fable cost ${usd(pm.subagentCostUsd)} (${pct(pm.subagentCostUsd / total)} of total) over ${pm.subagentMessages} messages.`,
      actions: [
        "Set `model: sonnet` (or `haiku` for search and file-reading agents) in the frontmatter of your subagent definitions in .claude/agents/*.md.",
        "Keep the premium model for the main session, where planning and hard decisions happen.",
      ],
      estimateUsd: pm.subagentSavingsIfSonnetUsd,
      estimateNote: `Up to ${usd(pm.subagentSavingsIfSonnetUsd)} on Sonnet 5.5, up to ${usd(pm.subagentSavingsIfHaikuUsd)} on Haiku 5.5, for the same token usage.`,
      caveat:
        "Cheaper subagents can miss things and trigger rework. Compare a week before and after.",
    });

  if (pm.mainCostUsd / total >= 0.5 && pm.mainSavingsIfSonnetUsd > 0)
    out.push({
      id: "main-model",
      title: "Use Sonnet for routine work, Opus for hard problems",
      evidence: `${pct(pm.mainCostUsd / total)} of cost (${usd(pm.mainCostUsd)}) is on Opus/Fable in main sessions.`,
      actions: [
        "Switch with /model sonnet for routine edits, tests, refactors and small fixes.",
        "Switch back with /model opus for design, debugging hard failures and unfamiliar code.",
      ],
      estimateUsd: pm.mainSavingsIfSonnetUsd,
      estimateNote: `Up to ${usd(pm.mainSavingsIfSonnetUsd)} if all of this ran on Sonnet 5.5; a realistic split saves a fraction of that.`,
      caveat:
        "Largest lever, largest quality risk. Do not switch everything; measure task outcomes, not only cost.",
    });

  const rb = a.cacheRebuilds;
  if (rb.avoidableUsd / total >= 0.05)
    out.push({
      id: "idle-cache-rebuild",
      title: "Avoid rebuilding large contexts after breaks",
      evidence: `${rb.afterIdle} requests re-cached a large context after an idle gap longer than the cache lifetime; those writes cost ${usd(rb.costUsd)} across ${rb.count} rebuilds.`,
      actions: [
        "Before a long break, finish the step or run /compact so less context has to be rebuilt.",
        "After a break, start unrelated work with /clear instead of continuing a large session.",
      ],
      estimateUsd: rb.avoidableUsd,
      estimateNote: `Up to ${usd(rb.avoidableUsd)}: the difference between cache-write and cache-read prices for those tokens.`,
      caveat:
        "Some breaks are unavoidable; the estimate assumes the cache would otherwise have been warm.",
    });

  if (
    report.costShare.cacheWrite >= 0.25 &&
    !out.some((r) => r.id === "idle-cache-rebuild")
  )
    out.push({
      id: "cache-churn",
      title: "Reduce cache rebuilds within sessions",
      evidence: `Cache writes are ${pct(report.costShare.cacheWrite)} of cost (${usd(report.costUsd.cacheWrite)}), more than is typical when sessions reuse their cache.`,
      actions: [
        "Avoid editing CLAUDE.md, adding or removing MCP servers, or switching models in the middle of a session: each invalidates the cached prefix.",
        "Group related work in one session rather than many short sessions that each pay to cache the same setup.",
      ],
      estimateUsd: null,
      estimateNote:
        "Cache writes cost 12.5–20x more than cache reads of the same tokens.",
      caveat:
        "Some writes are unavoidable: every new piece of context is written once.",
    });

  const pt = a.promptTokens;
  const msgs = report.totals.messages || 1;
  if ((pt.p90 ?? 0) >= 100000 || pt.over150k / msgs >= 0.1)
    out.push({
      id: "large-context",
      title: "Keep the working context smaller",
      evidence: `Median request carries ${pt.p50?.toLocaleString("en-US")} prompt tokens, 90th percentile ${pt.p90?.toLocaleString("en-US")}; ${pt.over150k} requests exceeded 150k.`,
      actions: [
        "Use /clear between unrelated tasks instead of one long session.",
        "Use /compact during long tasks, and keep CLAUDE.md and enabled MCP servers lean: they are sent with every request.",
      ],
      estimateUsd: null,
      estimateNote: `Every request re-sends the context; cache reads are ${pct(report.costShare.cachedRead)} of cost here and scale with context size.`,
      caveat:
        "Too aggressive clearing loses useful context and causes re-reads.",
    });

  const top = report.tools?.[0];
  const toolBytes = (report.tools ?? []).reduce((s, t) => s + t.outputBytes, 0);
  if (
    top &&
    toolBytes &&
    (top.outputBytes / toolBytes >= 0.4 || top.maxOutputBytes >= 100 * 1024)
  )
    out.push({
      id: "tool-output",
      title: `Trim ${top.name} output`,
      evidence: `${top.name} produced ${pct(top.outputBytes / toolBytes)} of tool output (${Math.round(top.outputBytes / 1024)} KB over ${top.calls} calls, largest ${Math.round(top.maxOutputBytes / 1024)} KB).`,
      actions:
        top.name === "Bash"
          ? [
              "Add to CLAUDE.md: run tests and builds in quiet mode and show only failures (for example `pytest -q`, `npm test 2>&1 | tail -50`).",
              "Add to CLAUDE.md: do not print whole logs, lockfiles or generated files; search them instead.",
            ]
          : [
              "Ask for narrower results (specific paths, line ranges, filters) and limit result size where the tool allows it.",
            ],
      estimateUsd: null,
      estimateNote:
        "Tool output stays in context and is paid for again on every later request in the session.",
      caveat: "Output size is measured in bytes, not tokens.",
    });

  const r = report.reads;
  if (r.calls >= 10 && r.repeated / r.calls >= 0.1)
    out.push({
      id: "repeated-reads",
      title: "Reduce re-reading of unchanged files",
      evidence: `${r.repeated} of ${r.calls} reads (${pct(r.repeated / r.calls)}) re-read the same file range with no edit in between.`,
      actions: [
        "Re-reads often follow /compact or very long sessions; shorter, focused sessions reduce them.",
        "For large files, point Claude at the function or line range it needs.",
      ],
      estimateUsd: null,
      estimateNote: "Usually a small share of cost on its own.",
      caveat: "Some re-reads are deliberate checks.",
    });

  return out.sort((x, y) => (y.estimateUsd ?? -1) - (x.estimateUsd ?? -1));
}
