# Noetivus docs

Noetivus reads the session transcripts Claude Code already keeps on the user's machine. It calls no model, makes no network requests and changes nothing. It prints a report, suggests concrete changes, and compares before and after.

Status: beta, Claude Code only. Apache-2.0. Source: https://github.com/Cofson/noetivus

## Install and run

```sh
git clone https://github.com/Cofson/noetivus.git
cd noetivus
node scripts/claude-report.js --days 30
```

- Node.js 18 or newer. No install step, no dependencies.
- Default transcript folders: `$CLAUDE_CONFIG_DIR/projects`, `~/.claude/projects`, `~/.config/claude/projects`. Pass a folder as an argument to read another one.
- Demo without real data: `node examples/demo-transcripts.js demo`, then `node scripts/claude-report.js demo --days 30`.

## Options

| Option | Meaning |
|---|---|
| `--days N` | Only messages from the last N days (default 30) |
| `--since TIME`, `--until TIME` | Time window: `YYYY-MM-DD` or ISO 8601 with time zone |
| `--cwd PATH` | Only sessions whose working folder is PATH or inside it (repeatable) |
| `--branch NAME` | Only messages recorded on git branch NAME |
| `--all` | No time filter |
| `--json` | Print the JSON report instead of the summary |
| `--share FILE` | Write the anonymized JSON report to FILE (safe to send) |
| `--compare BEFORE.json AFTER.json` | Compare two share files |
| `--merge FILE.json ...` | Combine several developers' share files into one team report |
| `--otel FILE ...` | Read Claude Code OpenTelemetry `api_request` events instead of transcripts (includes compaction and auxiliary requests) |
| `--group-by KEY` | With `--otel`: one member per user or per resource attribute |
| `--prices FILE` | Override built-in prices |

## What the report shows

- Cost at API list prices by model, cache type, tool and session, with Anthropic's per-model prices built in.
- Share of tokens vs share of cost. Cache reads are usually most of the tokens but a small part of the cost; cache writes and output are what is paid for.
- Recommendations, each with evidence, a confidence level and an upper bound on what it could save: re-caching large sessions after breaks, oversized contexts, large tool output, screenshots in context, model choice for routine work and for subagents.
- A cost check against Claude Code's own recorded estimate, per session.

On Pro, Max, Team or Enterprise seats the dollar figures are API-equivalent. On the Claude API, Bedrock or Google Cloud they are the bill.

## Status line

Shows what the cached context would cost to rebuild, warns shortly before an expensive cache expires, and shows what the next message costs once the cache is cold. Needs Claude Code 2.1.251 or later. In `~/.claude/settings.json`:

```json
{
  "statusLine": {
    "type": "command",
    "command": "node /path/to/noetivus/scripts/statusline.js"
  }
}
```

## Measure a change

```sh
node scripts/claude-report.js --days 30 --share before.json
# work for a week or two with one recommended change
node scripts/claude-report.js --days 14 --share after.json
node scripts/claude-report.js --compare before.json after.json
```

The comparison is normalized per session, message and tool call.

## The share file

Contains: token counts and estimated costs; model and tool names with call counts and output sizes; session dates; the recommendations.

Never contains: prompts or responses; file paths, file contents or commands; project or folder names; session IDs (sessions appear as short hashes).

## Estimate and budget before you build (spec-council)

spec-council is a sibling open-source project: a reviewed spec with requirement IDs, a P50/P90 cost estimate before any code is written, and a budget guard that stops Claude Code near the limit the user approves.

In Claude Code:

```text
/plugin marketplace add cofson/spec-council
/plugin install spec-council@cofson
/spec-council:build "a todo app with status filters"
```

The build stops after the estimate until the user approves the cost. To track it live and stop it at the budget, in a terminal:

```sh
pip install git+https://github.com/Cofson/spec-council
spec-council budget specs/todo-app.md --set 1.10
spec-council guard install    # then restart Claude Code
```

- Python 3.11 or newer. No API keys: reviews run through the local Claude Code CLI.
- Estimates are ranges, calibrated on five real builds so far ($0.44 to $1.02 each), not quotes.
- Only the user changes the budget. The agent's first `--set` asks the user to confirm; later changes and uninstalling are denied to the agent.
- Machine-readable output: `spec-council specs --json`, `spec-council show <id> --json`, `spec-council estimate <spec> --json`, `spec-council guard status --json`.
- Source: https://github.com/Cofson/spec-council

## What we know so far

In early tests with three developers, re-caching large sessions after breaks of more than an hour was the largest avoidable item for all three: 18% to 43% of their cost, as an upper bound. No before/after comparison has been completed yet, so Noetivus claims no savings.

## Free 15-minute readout

1. Run `node scripts/claude-report.js --days 30 --share share.json`. The file is plain JSON with no prompts, responses, paths or project names.
2. Email it to filip@noetivus.com with the subject "Free readout" and a line on the plan (seats, API, Bedrock or Google Cloud).
3. A 15-minute call on what the report shows. Free, no obligation.

## Need help rolling it out?

One shared Claude Code setup, help building with it, and a before/after measurement. Contact: filip@noetivus.com, subject "Rolling out Claude Code".

## Links

- Human version of this page: https://noetivus.com/docs/
- Known limits: https://github.com/Cofson/noetivus/blob/main/LIMITATIONS.md
- Not affiliated with Anthropic.
