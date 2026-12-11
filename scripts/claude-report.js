import {
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { claudeReport, parseJsonl } from "../src/claude-report.js";
import { CLAUDE_PRICES } from "../src/claude-pricing.js";
import { compareReports } from "../src/claude-compare.js";

const usage = `Usage: node scripts/claude-report.js [PATH ...] [options]

Reads Claude Code session transcripts and prints a token and cost report.
Default PATH: $CLAUDE_CONFIG_DIR/projects, ~/.claude/projects and
~/.config/claude/projects.

Options:
  --days N        Only messages from the last N days (default 30)
  --since DATE    Only messages since DATE (YYYY-MM-DD); overrides --days
  --all           No time filter
  --share FILE    Write the anonymized JSON report to FILE (safe to send)
  --json          Print the JSON report instead of the summary
  --prices FILE   Override built-in prices (same shape as src/claude-pricing.js)
  --compare BEFORE.json AFTER.json
                  Compare two --share files (before and after a change)
  --help`;

const args = process.argv.slice(2);
const opt = { days: 30, paths: [] };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const next = () => {
    if (i + 1 >= args.length) throw Error("Missing value for " + a);
    return args[++i];
  };
  if (a === "--help" || a === "-h") {
    console.log(usage);
    process.exit(0);
  } else if (a === "--days") opt.days = Number(next());
  else if (a === "--since") opt.since = next();
  else if (a === "--all") opt.all = true;
  else if (a === "--share") opt.share = next();
  else if (a === "--json") opt.json = true;
  else if (a === "--prices") opt.prices = next();
  else if (a === "--compare") opt.compare = [next(), next()];
  else if (a.startsWith("--"))
    throw Error("Unknown option " + a + "\n\n" + usage);
  else opt.paths.push(a);
}
if (opt.compare) {
  const load = (f) => JSON.parse(readFileSync(f, "utf8"));
  const c = compareReports(load(opt.compare[0]), load(opt.compare[1]));
  if (opt.json) {
    console.log(JSON.stringify(c, null, 2));
    process.exit(0);
  }
  const fmt = (v, metric) =>
    v == null
      ? "n/a"
      : metric.includes("share")
        ? (v * 100).toFixed(1) + "%"
        : metric.includes("USD")
          ? "$" + v.toFixed(4)
          : v.toLocaleString("en-US", { maximumFractionDigits: 1 });
  const lines = [
    `Before: ${c.before.sessions} sessions, ${c.before.messages} messages, $${c.before.costUsd.toFixed(2)}${c.before.since ? " (since " + c.before.since + ")" : ""}`,
    `After:  ${c.after.sessions} sessions, ${c.after.messages} messages, $${c.after.costUsd.toFixed(2)}${c.after.since ? " (since " + c.after.since + ")" : ""}`,
    "",
    "Metric".padEnd(42) +
      "Before".padStart(12) +
      "After".padStart(12) +
      "Change".padStart(10),
  ];
  for (const r of c.rows)
    lines.push(
      r.metric.padEnd(42) +
        fmt(r.before, r.metric).padStart(12) +
        fmt(r.after, r.metric).padStart(12) +
        (r.change == null
          ? ""
          : Math.round(r.change * 100) === 0
            ? "0%"
            : (r.change > 0 ? "+" : "") + Math.round(r.change * 100) + "%"
        ).padStart(10),
    );
  lines.push("", c.verdict);
  const rec = c.recommendations;
  if (rec.resolved.length)
    lines.push("No longer flagged: " + rec.resolved.join(", "));
  if (rec.remaining.length)
    lines.push("Still flagged: " + rec.remaining.join(", "));
  if (rec.new.length) lines.push("Newly flagged: " + rec.new.join(", "));
  lines.push("", ...c.warnings.map((w) => "Note: " + w));
  console.log(lines.join("\n"));
  process.exit(0);
}

if (!opt.all && !opt.since && !(Number.isFinite(opt.days) && opt.days > 0))
  throw Error("--days must be a positive number");
const since = opt.all
  ? null
  : (opt.since ??
    new Date(Date.now() - opt.days * 864e5).toISOString().slice(0, 10));
const sinceMs = since ? Date.parse(since) : 0;

const roots = opt.paths.length
  ? opt.paths.map((p) => resolve(p))
  : [
      process.env.CLAUDE_CONFIG_DIR &&
        join(process.env.CLAUDE_CONFIG_DIR, "projects"),
      join(homedir(), ".claude", "projects"),
      join(homedir(), ".config", "claude", "projects"),
    ].filter((p, i, all) => p && existsSync(p) && all.indexOf(p) === i);
if (!roots.length) {
  console.error(
    "No Claude Code transcripts found. Pass the projects folder as an argument.",
  );
  process.exit(1);
}

function* jsonlFiles(path) {
  const st = statSync(path);
  if (st.isFile()) {
    if (path.endsWith(".jsonl")) yield { path, mtime: st.mtimeMs };
    return;
  }
  for (const e of readdirSync(path, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    yield* jsonlFiles(join(path, e.name));
  }
}

const files = [];
let skipped = 0,
  scanned = 0;
for (const root of roots)
  for (const f of jsonlFiles(root)) {
    // A file not modified since the window start cannot hold newer messages.
    if (f.mtime < sinceMs) continue;
    scanned++;
    const parsed = parseJsonl(readFileSync(f.path, "utf8"));
    skipped += parsed.skipped;
    files.push({ events: parsed.events });
  }

const prices = opt.prices
  ? { ...CLAUDE_PRICES, ...JSON.parse(readFileSync(opt.prices, "utf8")) }
  : CLAUDE_PRICES;
const report = claudeReport(files, { since, prices });
report.totals.filesScanned = scanned;
report.totals.unreadableLines = skipped;

if (opt.share) writeFileSync(opt.share, JSON.stringify(report, null, 2) + "\n");
if (opt.json) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

if (!report.totals.messages) {
  console.log(
    `No Claude Code messages found${since ? " since " + since : ""} in ${scanned} transcript files` +
      (report.totals.apiErrors
        ? ` (${report.totals.apiErrors} error messages skipped)`
        : "") +
      ". Try --days 90 or --all, or pass the projects folder as an argument.",
  );
  process.exit(0);
}

const usd = (v) => "$" + v.toFixed(v >= 100 ? 0 : 2);
const pct = (v) => (v * 100).toFixed(0).padStart(3) + "%";
const num = (v) => v.toLocaleString("en-US");
const kb = (v) => (v / 1024).toFixed(0) + " KB";
const t = report.totals;
const out = [];
out.push(
  `Claude Code report ${since ? "since " + since : "(all time)"} · prices as of ${report.pricing.asOf}`,
  `${num(t.sessions)} sessions · ${num(t.messages)} API messages · ${num(t.toolCalls)} tool calls · ${t.filesScanned} files`,
  "",
  `Estimated cost (API list price): ${usd(report.costUsd.total)}`,
  ...(report.reportedCostUsd != null
    ? [
        `Claude Code's own estimate for the same ${t.sessions - t.partialSessions} whole sessions: ${usd(report.reportedCostUsd)} (ours ${usd(report.reportedComparableUsd)}, difference ${(((report.reportedComparableUsd - report.reportedCostUsd) / report.reportedCostUsd) * 100).toFixed(1)}%)`,
      ]
    : []),
  "",
  "                 tokens   share of tokens   share of cost",
);
for (const [k, label] of [
  ["cachedRead", "cache reads"],
  ["cacheWrite", "cache writes"],
  ["input", "uncached input"],
  ["output", "output"],
])
  out.push(
    `  ${label.padEnd(15)}${num(report.tokens[k]).padStart(12)}   ${pct(report.tokenShare[k]).padStart(15)}   ${pct(report.costShare[k]).padStart(13)}`,
  );
out.push("", "Models:");
for (const m of report.models)
  out.push(
    `  ${m.model.padEnd(22)} ${num(m.messages).padStart(7)} msgs  ${m.priced ? usd(m.costUsd) : "unpriced"}`,
  );
out.push("", "Tools by output size:");
for (const tool of report.tools.slice(0, 8))
  out.push(
    `  ${tool.name.padEnd(22)} ${num(tool.calls).padStart(7)} calls  ${kb(tool.outputBytes).padStart(9)} text` +
      (tool.images ? `  ${num(tool.images)} images` : ""),
  );
out.push(
  "",
  `Reads: ${num(report.reads.calls)} · repeated without edit: ${num(report.reads.repeated)} · after edit: ${num(report.reads.afterEdit)}`,
);
if (report.subagents.messages)
  out.push(
    `Subagents: ${num(report.subagents.messages)} msgs · ${usd(report.subagents.costUsd)}`,
  );
out.push("", "Most expensive sessions:");
for (const s of report.topSessions)
  out.push(
    `  ${s.id}  ${s.date ?? "          "}  ${num(s.messages).padStart(5)} msgs  ${num(s.toolCalls).padStart(5)} tools  ${usd(s.costUsd)}`,
  );
if (report.reconciliation?.length) {
  const rows = report.reconciliation;
  const resetSessions = rows.filter((r) => r.resets > 0).length;
  out.push(
    "",
    "Cost check against Claude Code's own estimate (whole sessions, largest gaps first):",
  );
  for (const r of rows.slice(0, 5))
    out.push(
      `  ${r.id}  ours ${usd(r.oursUsd).padStart(8)}` +
        (r.compactionEstUsd
          ? ` (+${usd(r.compactionEstUsd)} est. for ${r.compactions} compactions = ${usd(r.oursWithCompactionsUsd)}, ${(r.diffWithCompactionsPct > 0 ? "+" : "") + r.diffWithCompactionsPct.toFixed(1)}%)`
          : "") +
        `  Claude Code ${usd(r.reportedUsd).padStart(8)}  ` +
        `${r.diffPct == null ? "" : (r.diffPct > 0 ? "+" : "") + r.diffPct.toFixed(1) + "%"}` +
        `  files ${r.files}  restarts ${r.resets ?? "?"}  compactions ${r.compactions}`,
    );
  if (resetSessions)
    out.push(
      `  ${resetSessions} session(s) were resumed in a new process; Claude Code's figure then covers only the last run.`,
    );
}

if (report.recommendations.length) {
  out.push(
    "",
    "Recommendations (estimates are upper bounds; verify with --compare):",
  );
  report.recommendations.forEach((r, i) => {
    out.push(
      "",
      `${i + 1}. ${r.title} [${r.confidence} confidence]`,
      `   Why: ${r.evidence}`,
    );
    for (const a of r.actions) out.push(`   - ${a}`);
    out.push(`   Potential: ${r.estimateNote}`, `   Caveat: ${r.caveat}`);
  });
}
const extra = report.signals.filter((s) =>
  ["unpriced", "dominant-session"].includes(s.id),
);
if (!report.recommendations.length && report.signals.length) {
  out.push("", "Signals (where to look, not proof of waste):");
  for (const s of report.signals) out.push("  - " + s.text);
} else for (const s of extra) out.push("", "Note: " + s.text);
if (t.apiErrors || t.unreadableLines)
  out.push(
    "",
    `Skipped: ${t.apiErrors} error messages, ${t.unreadableLines} unreadable lines.`,
  );
out.push("", report.note);
if (opt.share) out.push(`Anonymized report written to ${opt.share}.`);
console.log(out.join("\n"));
