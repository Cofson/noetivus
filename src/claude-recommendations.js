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
      confidence: "medium",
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
      confidence: "low",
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
  if (rb.avoidableUsd / total >= 0.05) {
    const hour = rb.oneHourCache > 0 && rb.oneHourCache === rb.afterIdle;
    out.push({
      id: "idle-cache-rebuild",
      confidence: "high",
      title: "Avoid rebuilding large contexts after breaks",
      evidence:
        `${rb.afterIdle} requests re-cached a large context after an idle gap longer than the cache lifetime; those writes cost ${usd(rb.costUsd)} (${pct(rb.costUsd / total)} of total).` +
        (hour
          ? " These sessions use a 1-hour cache, so each rebuild followed a break of more than an hour."
          : ""),
      actions: [
        "After a break of more than " +
          (hour ? "an hour" : "a few minutes") +
          ", start a new session with a short summary of where you were instead of resuming a very large one.",
        "If you prefer to keep the session, run /compact before the break. Compaction is itself a request that re-reads the whole context once, so it saves less.",
      ],
      estimateUsd: rb.avoidableUsd,
      estimateNote:
        `Up to ${usd(rb.avoidableUsd)} by starting a new session after long breaks` +
        (rb.netIfCompactUsd != null
          ? `; about ${usd(rb.netIfCompactUsd)} by running /compact before each break, because the compaction request costs roughly one uncached read of the context (estimated: it is not logged in transcripts).`
          : "."),
      caveat:
        "A new session loses detail that the summary does not carry. The estimate assumes the cache would otherwise have been warm.",
    });
  }

  if (
    report.costShare.cacheWrite >= 0.25 &&
    !out.some((r) => r.id === "idle-cache-rebuild")
  )
    out.push({
      id: "cache-churn",
      confidence: "medium",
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
      confidence: "medium",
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

  const tools = report.tools ?? [];
  const toolBytes = tools.reduce((x, t) => x + t.outputBytes, 0);
  const top = [...tools].sort((x, y) => y.outputBytes - x.outputBytes)[0];
  if (
    top &&
    toolBytes &&
    // A dominant share of a small total is not worth acting on: require real
    // volume (about 50k tokens in total) or one very large result.
    ((top.outputBytes / toolBytes >= 0.4 && top.outputBytes >= 200 * 1024) ||
      top.maxOutputBytes >= 100 * 1024)
  ) {
    const mcp = top.name.startsWith("mcp:");
    // About four bytes of text per token: an order-of-magnitude guide only.
    const approxTokens = Math.round(top.maxOutputBytes / 4 / 1000);
    out.push({
      id: "tool-output",
      confidence: "high",
      title: `Trim ${top.name} output`,
      evidence: `${top.name} produced ${pct(top.outputBytes / toolBytes)} of text tool output (${Math.round(top.outputBytes / 1024)} KB over ${top.calls} calls; largest single result ${Math.round(top.maxOutputBytes / 1024)} KB, roughly ${approxTokens}k tokens).`,
      actions: mcp
        ? [
            "Use the server's filters, field selection or pagination so each call returns less.",
            "Claude Code warns above 10,000 tokens per MCP result and by default caps results at 25,000 tokens (MAX_MCP_OUTPUT_TOKENS). If that variable was raised, lower it so large results go to a file instead of the context.",
            "Run heavy lookups in a subagent, so only its summary enters the main session.",
          ]
        : top.name === "PowerShell"
          ? [
              "Add to CLAUDE.md: run tests and builds quietly and show only failures (for example pipe through `Select-Object -Last 50`).",
              "Add to CLAUDE.md: do not print whole logs or generated files with Get-Content; use Select-String instead.",
            ]
          : top.name === "Bash"
            ? [
                "Add to CLAUDE.md: run tests and builds in quiet mode and show only failures (for example `pytest -q`, `npm test 2>&1 | tail -50`).",
                "Add to CLAUDE.md: do not print whole logs, lockfiles or generated files; search them instead.",
              ]
            : [
                "Ask for narrower results (specific paths, line ranges, filters) and limit result size where the tool allows it.",
              ],
      estimateUsd: null,
      estimateNote:
        "Tool output stays in context: it is written to the cache once and re-read on every later request in the session.",
      caveat: "Measured in bytes of text, not tokens.",
    });
  }

  const imageTools = tools
    .filter((t) => t.images > 0)
    .sort((x, y) => y.images - x.images);
  const images = imageTools.reduce((x, t) => x + t.images, 0);
  if (images >= 20)
    out.push({
      id: "screenshots",
      confidence: "medium",
      title: "Keep screenshots out of the main context",
      evidence: `${images} images were returned by tools (${imageTools
        .slice(0, 3)
        .map((t) => `${t.name}: ${t.images}`)
        .join(
          ", ",
        )}). Every image stays in context and is re-sent on each later request.`,
      actions: [
        "Prefer text snapshots or element queries over screenshots; take a screenshot only when layout matters.",
        "Run long browser or UI sessions in a subagent, so screenshots stay in its context and only a summary returns.",
      ],
      estimateUsd: null,
      estimateNote:
        "Image token cost depends on resolution and is not measured here.",
      caveat: "Some UI work needs screenshots to be done well.",
    });

  const r = report.reads;
  if (r.calls >= 10 && r.repeated / r.calls >= 0.1)
    out.push({
      id: "repeated-reads",
      confidence: "low",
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

  // Most reliable first; within the same confidence, larger estimates first.
  const rank = { high: 0, medium: 1, low: 2 };
  return out.sort(
    (x, y) =>
      rank[x.confidence] - rank[y.confidence] ||
      (y.estimateUsd ?? -1) - (x.estimateUsd ?? -1),
  );
}
