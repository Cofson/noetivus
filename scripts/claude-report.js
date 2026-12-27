import {
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import {
  claudeReport,
  readJsonlFile,
  parseWindowTime,
} from "../src/claude-report.js";
import { CLAUDE_PRICES } from "../src/claude-pricing.js";
import { compareReports } from "../src/claude-compare.js";
import { mergeReports } from "../src/claude-merge.js";
import {
  parseOtelLogs,
  otelToEvents,
  groupRecords,
  costBySource,
} from "../src/claude-otel.js";
import { basename } from "node:path";

// On macOS a write to a pipe is asynchronous, so process.exit() straight after
// console.log can cut the output short (at 64 KB): a large --json report then
// arrives as invalid JSON. Wait until the text is written, then exit.
async function printAndExit(text, code = 0) {
  await new Promise((done) => process.stdout.write(text + "\n", done));
  process.exit(code);
}

const usage = `Usage: node ${basename(process.argv[1] ?? "claude-report.js")} [PATH ...] [options]

Reads Claude Code session transcripts and prints a token and cost report.
Default PATH: $CLAUDE_CONFIG_DIR/projects, ~/.claude/projects and
~/.config/claude/projects.

Options:
  --days N        Only messages from the last N days (default 30)
  --since TIME    Only messages since TIME: YYYY-MM-DD, or an ISO 8601
                  date-time with time zone (2026-12-14T21:00:00+01:00);
                  overrides --days
  --until TIME    Only messages up to TIME (same formats; a date means the
                  end of that day, local time)
  --cwd PATH      Only messages whose working folder is PATH or inside it.
                  Repeat for several folders (e.g. git worktrees)
  --branch NAME   Only messages recorded on git branch NAME
  --all           No time filter
  --share FILE    Write the anonymized JSON report to FILE (safe to send)
  --json          Print the JSON report instead of the summary
  --prices FILE   Override built-in prices (same shape as src/claude-pricing.js)
  --compare BEFORE.json AFTER.json
                  Compare two --share files (before and after a change)
  --merge FILE.json ...
                  Combine several developers' --share files into one team
                  report (file names become member labels)
  --otel FILE ... Read Claude Code's OpenTelemetry api_request events
                  (OTLP/JSON exports, or files from scripts/otel-receive.js)
                  instead of transcripts. Includes compaction and auxiliary
                  requests that transcripts do not log
  --group-by KEY  With --otel: one member per user (KEY = user; ids are
                  hashed) or per resource attribute (e.g. team.id)
  --help`;

const args = process.argv.slice(2);
const opt = { days: 30, paths: [], cwds: [] };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const next = () => {
    if (i + 1 >= args.length) throw Error("Missing value for " + a);
    return args[++i];
  };
  if (a === "--help" || a === "-h") {
    await printAndExit(usage);
  } else if (a === "--days") opt.days = Number(next());
  else if (a === "--since") opt.since = next();
  else if (a === "--until") opt.until = next();
  else if (a === "--cwd") opt.cwds.push(resolve(next()));
  else if (a === "--branch") opt.branch = next();
  else if (a === "--all") opt.all = true;
  else if (a === "--share") opt.share = next();
  else if (a === "--json") opt.json = true;
  else if (a === "--prices") opt.prices = next();
  else if (a === "--compare") opt.compare = [next(), next()];
  else if (a === "--group-by") opt.groupBy = next();
  else if (a === "--otel") {
    opt.otel = [];
    while (i + 1 < args.length && !args[i + 1].startsWith("--"))
      opt.otel.push(args[++i]);
    if (!opt.otel.length) throw Error("--otel needs at least one file");
  } else if (a === "--merge") {
    opt.merge = [];
    while (i + 1 < args.length && !args[i + 1].startsWith("--"))
      opt.merge.push(args[++i]);
    if (!opt.merge.length) throw Error("--merge needs at least one file");
  } else if (a.startsWith("--"))
    throw Error("Unknown option " + a + "\n\n" + usage);
  else opt.paths.push(a);
}
if (opt.compare) {
  const load = (f) => JSON.parse(readFileSync(f, "utf8"));
  const c = compareReports(load(opt.compare[0]), load(opt.compare[1]));
  if (opt.json) {
    await printAndExit(JSON.stringify(c, null, 2));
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
  await printAndExit(lines.join("\n"));
}

if (!opt.all && !opt.since && !(Number.isFinite(opt.days) && opt.days > 0))
  throw Error("--days must be a positive number");
const since = opt.all
  ? null
  : (opt.since ??
    new Date(Date.now() - opt.days * 864e5).toISOString().slice(0, 10));
const sinceMs = since ? parseWindowTime(since, "since") : 0;
if (opt.until) parseWindowTime(opt.until, "until");

let report,
  scanned = 0;
if (opt.groupBy && !opt.otel) throw Error("--group-by needs --otel");
if (opt.otel) {
  if (opt.cwds.length || opt.branch)
    throw Error(
      "--cwd and --branch need transcripts: telemetry has no folder or branch",
    );
  const untilMs = opt.until ? parseWindowTime(opt.until, "until") : Infinity;
  let records = [],
    skipped = 0;
  for (const f of opt.otel) {
    const parsed = parseOtelLogs(readFileSync(f, "utf8"));
    records.push(...parsed.records);
    skipped += parsed.skipped;
    scanned++;
  }
  records = records.filter((r) => {
    const t = Date.parse(r["event.timestamp"]);
    return !Number.isFinite(t) || (t >= sinceMs && t <= untilMs);
  });
  const prices = opt.prices
    ? { ...CLAUDE_PRICES, ...JSON.parse(readFileSync(opt.prices, "utf8")) }
    : CLAUDE_PRICES;
  const build = (list) =>
    claudeReport([{ events: otelToEvents(list) }], {
      since,
      until: opt.until ?? null,
      prices,
      compactionsLogged: true,
    });
  if (opt.groupBy) {
    const groups = [...groupRecords(records, opt.groupBy)].sort((a, b) =>
      a[0].localeCompare(b[0]),
    );
    report = mergeReports(
      groups.map(([, list]) => build(list)),
      groups.map(([k]) => k),
    );
  } else report = build(records);
  report.otel = {
    files: opt.otel.length,
    requests: records.length,
    skippedLines: skipped,
    groupBy: opt.groupBy ?? null,
    bySource: costBySource(records),
  };
  report.totals.filesScanned = scanned;
  report.totals.unreadableLines = skipped;
} else if (opt.merge) {
  const load = (f) => JSON.parse(readFileSync(f, "utf8"));
  report = mergeReports(
    opt.merge.map(load),
    opt.merge.map((f) => basename(f).replace(/\.json$/i, "")),
  );
} else {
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
  let skipped = 0;
  for (const root of roots)
    for (const f of jsonlFiles(root)) {
      // A file not modified since the window start cannot hold newer messages.
      if (f.mtime < sinceMs) continue;
      scanned++;
      const parsed = await readJsonlFile(f.path);
      skipped += parsed.skipped;
      files.push({ events: parsed.events });
    }

  const prices = opt.prices
    ? { ...CLAUDE_PRICES, ...JSON.parse(readFileSync(opt.prices, "utf8")) }
    : CLAUDE_PRICES;
  report = claudeReport(files, {
    since,
    until: opt.until ?? null,
    cwds: opt.cwds.length ? opt.cwds : null,
    branch: opt.branch ?? null,
    prices,
  });
  report.totals.filesScanned = scanned;
  report.totals.unreadableLines = skipped;
}

if (opt.share) {
  // The per-session list is for local use (e.g. spec-council actual); the
  // shared file keeps its existing shape.
  const { sessions: _sessions, ...shared } = report;
  writeFileSync(opt.share, JSON.stringify(shared, null, 2) + "\n");
}
if (opt.json) {
  await printAndExit(JSON.stringify(report, null, 2));
}

if (!report.totals.messages) {
  await printAndExit(
    `No Claude Code messages found${since ? " since " + since : ""} in ${scanned} ${opt.otel ? "telemetry" : "transcript"} files` +
      (report.totals.apiErrors
        ? ` (${report.totals.apiErrors} error messages skipped)`
        : "") +
      (opt.cwds.length || opt.branch || opt.until
        ? " matching the --cwd, --branch or --until filters."
        : ". Try --days 90 or --all, or pass the projects folder as an argument."),
  );
}

const usd = (v) => "$" + v.toFixed(v >= 100 ? 0 : 2);
const pct = (v) => (v * 100).toFixed(0).padStart(3) + "%";
const num = (v) => v.toLocaleString("en-US");
const kb = (v) => (v / 1024).toFixed(0) + " KB";
const t = report.totals;
const out = [];
const f = report.filters;
const filterText = f
  ? [
      f.folders ? `${f.folders} folder(s)` : null,
      f.branch ? `branch ${opt.branch ?? f.branch}` : null,
      report.window?.until ? "until " + report.window.until : null,
    ].filter(Boolean)
  : [];
out.push(
  `Claude Code ${report.team ? `team report (${report.team.members} members)` : "report"} ${report.window?.since ? "since " + report.window.since : "(all time)"}${filterText.length ? " · " + filterText.join(", ") : ""} · prices as of ${report.pricing.asOf}`,
  `${num(t.sessions)} sessions · ${num(t.messages)} API messages · ${num(t.toolCalls)} tool calls · ${t.filesScanned} files`,
  "",
  `Estimated cost (API list price): ${usd(report.costUsd.total)}`,
  ...(report.reportedCostUsd != null && !report.team
    ? [
        `Claude Code's own estimate for the same ${t.sessions - t.partialSessions} whole sessions: ${usd(report.reportedCostUsd)} (ours ${usd(report.reportedComparableUsd)}, difference ${(((report.reportedComparableUsd - report.reportedCostUsd) / report.reportedCostUsd) * 100).toFixed(1)}%)`,
      ]
    : []),
  "",
  "                       tokens   share of tokens   share of cost",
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
if (filterText.length && t.partialSessions)
  out.push(
    "",
    `${t.partialSessions} session(s) also had messages outside the filters (another branch, folder or time); only the matching messages are counted.`,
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
if (report.otel) {
  out.push(
    "",
    "Requests by source (Claude Code's own cost_usd from telemetry):",
  );
  for (const [k, v] of Object.entries(report.otel.bySource))
    out.push(
      `  ${k.padEnd(12)} ${num(v.requests).padStart(7)} requests  ${usd(v.costUsd)}`,
    );
} else if (report.subagents.messages)
  out.push(
    `Subagents: ${num(report.subagents.messages)} msgs · ${usd(report.subagents.costUsd)}`,
  );
if (report.members) {
  out.push("", "Members:");
  for (const m of report.members)
    out.push(
      `  ${m.member.padEnd(16)} ${num(m.sessions).padStart(4)} sessions  ${num(m.messages).padStart(7)} msgs  ${usd(m.costUsd).padStart(9)}  ${pct(m.share)}  idle re-cache up to ${usd(m.idleRebuildAvoidableUsd)}` +
        (m.costCheckPct == null
          ? ""
          : `  vs Claude Code ${(m.costCheckPct > 0 ? "+" : "") + m.costCheckPct.toFixed(1)}%`),
    );
}
const cc = report.analysis?.claudeCode;
const causes = report.analysis?.cacheRebuilds?.causes;
if (cc && causes) {
  const range =
    cc.minVersion == null
      ? "version not recorded"
      : cc.minVersion === cc.maxVersion
        ? cc.minVersion
        : `${cc.minVersion} to ${cc.maxVersion}`;
  out.push(
    "",
    `Claude Code: ${range} · ${cc.withIdleCompaction} of ${cc.sessions} sessions on a version with idle compaction (${cc.features.idleCompaction}+)` +
      (cc.unknownVersion ? ` · ${cc.unknownVersion} unknown` : "") +
      ` · ${report.analysis.compactions.idleInferred ?? 0} idle compactions (inferred)`,
    "Cache rebuilds by likely cause (inferred from transcripts):",
  );
  for (const [k, label] of [
    ["ttlExpired", "break longer than cache"],
    ["afterCompaction", "after compaction"],
    ["modelChanged", "model switch"],
    ["unexplained", "other (CLAUDE.md, tools, MCP...)"],
  ])
    if (causes[k].count)
      out.push(
        `  ${label.padEnd(33)} ${num(causes[k].count).padStart(5)}  ${usd(causes[k].costUsd)}`,
      );
}
out.push("", "Most expensive sessions:");
for (const s of report.topSessions)
  out.push(
    `  ${s.member ? s.member.padEnd(12) + " " : ""}${s.id}  ${s.date ?? "          "}  ${num(s.messages).padStart(5)} msgs  ${num(s.toolCalls).padStart(5)} tools  ${usd(s.costUsd)}`,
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
      `  ${r.member ? r.member.padEnd(12) + " " : ""}${r.id}  ours ${usd(r.oursUsd).padStart(8)}` +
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
for (const w of report.warnings ?? []) out.push("", "Warning: " + w);
out.push("", report.note);
if (opt.share) out.push(`Anonymized report written to ${opt.share}.`);
console.log(out.join("\n"));
