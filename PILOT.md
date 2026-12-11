# Noetivus team pilot

A three-week pilot that shows where a team's Claude Code spend goes, tries one
or two changes, and measures whether they helped. Each developer spends about
two minutes per run, three runs in total. No model is called and nothing is
uploaded: developers send one JSON file each.

## What the team gets

- A team report: cost at API list prices by model, tool and session, where
  context grows, and how much is spent re-caching large sessions after breaks.
- A short list of concrete changes, each with the evidence behind it, a
  confidence level and an upper bound on what it could save.
- After three weeks: the same report again and a before/after comparison per
  session, message and tool call, with a check that the work still got done.

On Pro, Max, Team or Enterprise seats the dollar figures are API-equivalent:
savings show up as quota that lasts longer, not as a smaller bill. On the
Claude API, Bedrock or Google Cloud they are the bill.

## Requirements

- Node.js 18 or newer (`node --version`).
- Claude Code used on that machine in the period. Claude Code keeps session
  transcripts locally for a limited time (30 days by default, the
  `cleanupPeriodDays` setting), so the baseline covers at most that period.
- The single file `noetivus-report.mjs` (about 55 KB, no dependencies).

## Plan

**Week 0, baseline.** Each developer runs, in any folder:

```sh
node noetivus-report.mjs --days 30 --share dev-NAME.json
```

and sends `dev-NAME.json` (an alias is fine; the file name becomes the label in
the team report). The maintainer merges the files:

```sh
node noetivus-report.mjs --merge dev-*.json --share team-before.json
```

and walks the team through the result in a 30-minute call. Together you pick
one or two changes to try, usually the ones marked high confidence.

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

## Known limits

- Costs are estimates at Anthropic's published list prices (the date is in the
  report). Negotiated discounts and partner-cloud prices are not applied.
- Our estimate typically lands a few percent below Claude Code's own figure.
  Compaction requests are not logged in transcripts and are estimated. The
  report shows the check per session and per member.
- Savings in recommendations are upper bounds. Only the week-3 comparison
  shows what changed, and different work in the two periods can explain part
  of any difference.
