# Noetivus team pilot

A three-week pilot that shows where a team's Claude Code spend goes, tries one
or two changes, and measures whether they helped. No model is called.

Two ways to collect data; pick one before week 0:

- **Files** (default): each developer runs the report locally, about two
  minutes, three times in total, and sends one JSON file. Nothing else leaves
  their machine.
- **Telemetry**: an admin turns on Claude Code's OpenTelemetry export once,
  for everyone, and the maintainer runs the report on it. Developers do
  nothing. It also captures compaction and auxiliary requests that
  transcripts do not log. See [docs/otel.md](docs/otel.md).

## What the team gets

- A team report: cost at API list prices by model, tool and session, where
  context grows, and how much is spent re-caching large sessions after breaks,
  with the likely cause of each rebuild and which of them Claude Code's own
  features (idle compaction, the one-hour cache) should already prevent.
- A short list of concrete changes, each with the evidence behind it, a
  confidence level and an upper bound on what it could save.
- After three weeks: the same report again and a before/after comparison per
  session, message and tool call, with a check that the work still got done.

On Pro, Max, Team or Enterprise seats the dollar figures are API-equivalent:
savings show up as quota that lasts longer, not as a smaller bill. On the
Claude API, Bedrock or Google Cloud they are the bill.

## Requirements

- Node.js 18 or newer (`node --version`).
- Files: Claude Code used on that machine in the period. Claude Code keeps
  session transcripts locally for a limited time (30 days by default, the
  `cleanupPeriodDays` setting), so the baseline covers at most that period.
  Developers need the single file `noetivus-report.mjs` (about 80 KB, no
  dependencies), attached with its SHA-256 checksum to each
  [release](https://github.com/Cofson/noetivus/releases/latest).
- Telemetry: someone who can set Claude Code environment variables for the
  team (managed settings), and a machine the developers can reach for the
  receiver, or an existing OpenTelemetry Collector. The baseline starts on the
  day telemetry is turned on, so allow a week of data before week 0.
- Claude Code 2.1.290 or newer is recommended: idle compaction, on by default
  from that version, removes much of the re-caching after breaks. The report
  shows which versions the team ran; with files it reads them from the
  transcripts.

## Plan

**Week 0, baseline (files).** Each developer runs, in any folder:

```sh
node noetivus-report.mjs --days 30 --share dev-NAME.json
```

and sends `dev-NAME.json` (an alias is fine; the file name becomes the label in
the team report). The maintainer merges the files:

```sh
node noetivus-report.mjs --merge dev-*.json --share team-before.json
```

**Week 0, baseline (telemetry).** The maintainer runs:

```sh
node scripts/claude-report.js --otel events.jsonl --days 7 --group-by user --share team-before.json
```

`--group-by team.id` instead gives one row per team, if the admin set
`OTEL_RESOURCE_ATTRIBUTES=team.id=...`.

Either way, the maintainer walks the team through the result in a 30-minute
call. Together you pick one or two changes to try, usually the ones marked
high confidence. Settings changes (update Claude Code, check idle compaction,
the one-hour cache) come first: they apply to everyone without changing how
anyone works.

Optional for developers: the [status line](README.md#status-line) shows what
the cached context would cost to rebuild, so the cost of a cold session is
visible before the next message.

**Weeks 1 to 2, try the changes.** Work as usual with the agreed changes.
Note anything that got worse: lost context, more re-explaining, slower work.

**Week 3, measure.** Each developer runs the report for the trial period:

```sh
node noetivus-report.mjs --days 14 --share dev-NAME-after.json
```

The maintainer merges and compares:

```sh
node noetivus-report.mjs --merge dev-*-after.json --share team-after.json
node noetivus-report.mjs --compare team-before.json team-after.json
```

With telemetry, the maintainer runs the week-0 command again with
`--days 14 --share team-after.json`, then the same `--compare`.

plus three questions to each developer: did the work get done as well, did the
changes cost time, would you keep them.

## Success criteria (agree on them before week 0)

- Cost per session and per message down by 15% or more in the trial period.
- No developer reports that quality or speed suffered.
- The team wants to keep at least one change.

If cost drops but quality suffered, the pilot did not succeed, whatever the
numbers say.

## Privacy and security review

- Runs locally and makes no network requests. It reads Claude Code's
  transcripts under `~/.claude/projects` (or `$CLAUDE_CONFIG_DIR/projects`)
  and writes only the file named after `--share`.
- Read-only: it does not change transcripts, settings or code.
- The JSON file contains token counts, estimated costs, model names, tool names
  with call counts and output sizes, read counts, session dates and the
  recommendations. It does not contain prompts, responses, file paths, file
  contents, commands, project or folder names, or session IDs: sessions and
  MCP servers appear as 8-character hashes. Developers can open the file
  before sending it; it is plain JSON.
- The tool is one readable JavaScript file with no dependencies, so it can be
  reviewed before running.
- Telemetry: Claude Code sends events to the endpoint the admin sets.
  Prompts, responses and tool details are not exported unless their own
  settings are turned on (`OTEL_LOG_USER_PROMPTS` and others; leave them
  off). The receiver (`scripts/otel-receive.js`) keeps only `api_request`
  events, minimized to tokens, cost, model, session, version and identity;
  identities are stored as hashes, the file is readable only by its owner, and
  any network-facing receiver requires a bearer token. Reports show users as
  hashes. Put the receiver behind TLS if it is reachable outside a private
  network.

## Known limits

- Costs are estimates at Anthropic's published list prices (the date is in the
  report). Negotiated discounts and partner-cloud prices are not applied.
- With files, our estimate typically lands a few percent below Claude Code's
  own figure: compaction requests are not logged in transcripts and are
  estimated. With telemetry they are logged and priced. The report shows the
  check per session and per member.
- The telemetry path has been tested against Claude Code's documented event
  format, not yet on a live team export: this pilot may be the first. Keep the
  file path as a fallback for week 0.
- Telemetry carries no tool output sizes, file reads or screenshots, so those
  recommendations appear only with files.
- Savings in recommendations are upper bounds. Only the week-3 comparison
  shows what changed, and different work in the two periods can explain part
  of any difference.
