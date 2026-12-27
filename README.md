# Noetivus

[![tests](https://github.com/Cofson/noetivus/actions/workflows/ci.yml/badge.svg)](https://github.com/Cofson/noetivus/actions/workflows/ci.yml) [![license](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

Find out where your Claude Code tokens and money go, get concrete changes to
try, and measure whether they helped.

> **The question it answers:** Where do the tokens and money go, and did a change help?
>
> Part of a [set of open-source tools](https://github.com/Cofson) for checking the work before you trust it.

**Status:** 1.0, Claude Code only. No savings are claimed yet; see [early results](#early-results).

Noetivus reads the session transcripts Claude Code already keeps on your
machine. It calls no model, makes no network requests and changes nothing. It
prints a report and can write an anonymized JSON file that is safe to share:
no prompts, responses, file paths, file contents, commands or project names.

```sh
git clone https://github.com/Cofson/noetivus.git
cd noetivus
node scripts/claude-report.js --days 30
```

Node.js 18 or newer. No install step: the report has no dependencies. Without
git, download `noetivus-report.mjs` from the
[latest release](https://github.com/Cofson/noetivus/releases/latest) and run
`node noetivus-report.mjs --days 30` with the same options.

![Noetivus report on invented sessions: cost by cache type, then the largest recommendation with its evidence, upper bound and caveat](docs/images/report.png)

*The start of a report on invented sessions. To try it without your own data:*

```sh
node examples/demo-transcripts.js demo
node scripts/claude-report.js demo --days 30
```

## What it shows

- **Cost at API list prices** by model, cache type, tool and session, with
  Anthropic's per-model prices built in (5-minute and 1-hour cache writes,
  Haiku 5.5 long-prompt pricing, fast mode, US-only inference).
- **Share of tokens vs share of cost.** Cache reads are usually most of the
  tokens but a small part of the cost; cache writes and output are what you
  pay for.
- **Recommendations** with the evidence behind them, a confidence level and an
  upper bound on what each could save: re-caching large sessions after
  breaks, oversized contexts, large tool output, screenshots in context,
  model choice for routine work and for subagents.
- **A cost check** against Claude Code's own recorded estimate, per session,
  including an estimate for compaction requests that transcripts do not log.

On Pro, Max, Team or Enterprise seats the dollar figures are API-equivalent:
savings show up as quota that lasts longer. On the Claude API, Bedrock or
Google Cloud they are the bill.

## Measure a change

```sh
node scripts/claude-report.js --days 30 --share before.json
# work for a week or two with one recommended change
node scripts/claude-report.js --days 14 --share after.json
node scripts/claude-report.js --compare before.json after.json
```

The comparison normalizes per session, message and tool call, shows which
recommendations are no longer flagged, and warns about small samples and
different report versions. Lower cost only counts if the work still got done.

## Status line

Claude Code passes its prompt cache state to status line scripts. This one
prices it: what the cached context would cost to rebuild, a warning shortly
before an expensive cache expires, and what the next message costs once it is
cold. Add to `~/.claude/settings.json`:

```json
{
  "statusLine": {
    "type": "command",
    "command": "node /path/to/noetivus/scripts/statusline.js"
  }
}
```

```text
$3.12 session · cache expires in 6m (re-cache 250k ≈ $2.00) · 250k ctx
```

Needs Claude Code 2.1.251 or later. Prices are API list prices; on Pro, Max,
Team and Enterprise plans they are API-equivalent, not billed amounts.

## Teams

Each developer sends their `--share` file; one person merges them:

```sh
node scripts/claude-report.js --merge dev-*.json --share team.json
```

The team report has per-member rows and per-member cost checks, and works
with `--compare`. [PILOT.md](PILOT.md) is a three-week measurement plan a team
can run on its own, including a privacy section for a security review. Developers who should
not clone the repository can download the single dependency-free file
`noetivus-report.mjs` from the
[latest release](https://github.com/Cofson/noetivus/releases/latest), with its
SHA-256 checksum, or build it with `npm run bundle`.

Teams that export Claude Code's OpenTelemetry events can skip the files: one
person runs the report on the telemetry, per user or per team, and it includes
compaction and auxiliary requests that transcripts do not log. See
[docs/otel.md](docs/otel.md).

```sh
node scripts/claude-report.js --otel events.jsonl --days 14 --group-by user
```

## One piece of work

Filter the report to one repository, branch and time window, for example the
cost of building one feature:

```sh
node scripts/claude-report.js --all \
  --cwd ~/code/my-app --branch spec/rate-limiter \
  --since 2026-12-14T09:00:00+01:00 --json
```

`--cwd` can be repeated (git worktrees), and only matching messages are
counted. With a filter, `--json` adds a per-session list; the fields other
tools can rely on are in [docs/json-contract.md](docs/json-contract.md).
[spec-council](https://github.com/Cofson/spec-council)'s `actual` command uses this to compare a build's estimate with
what it really cost.

## Early results

In early tests with three developers, re-caching large sessions after breaks
of more than an hour was the largest avoidable item for all three (18% to 43%
of their cost, as an upper bound). After accounting for compaction, the
estimate came within a few percent of Claude Code's own figure for two of
them; one gap is not yet explained. No before/after comparison has been
completed yet, so no savings are claimed.

## Limits

- Costs are estimates at Anthropic's published list prices (the date is in
  every report). Negotiated discounts and partner-cloud prices are not applied.
- The transcript format is not documented by Anthropic and can change between
  Claude Code versions.
- Savings in recommendations are upper bounds. Only a before/after comparison
  shows what changed, and different work in the two periods can explain part
  of any difference.

See [LIMITATIONS.md](LIMITATIONS.md) for the full list and
[TESTERS.md](TESTERS.md) for the tester flow.

## Research: context selection

Noetivus started as an experiment in deterministic context selection: can
sending a model fewer, better-chosen files cut tokens without losing quality?
Small local pilots on Ollama, partly with synthetic tasks:

| Pilot                                                      | Token change | Quality                          |
| ---------------------------------------------------------- | -----------: | -------------------------------- |
| Comprehension holdout, 3 models, 10 tasks × 2 repeats each |      −49.70% | 60/60 both arms                  |
| Functional pilot, 3 models, pooled repeated runs           |      −53.29% | 28/48 → 36/48, **2 regressions** |
| Shipping follow-up (`functional-shipping-v2`)              |  **+22.98%** | 2/2 both arms                    |

Selection removed tokens in controlled tasks with injected distractor files.
It is not shown to save on representative tasks, in paid multi-step agent
loops, or once prompt caching is priced in; in the shipping follow-up the
candidate used more tokens than the baseline. Full tables and caveats:
[benchmark evidence](docs/benchmark-results.md), aggregates in
[docs/evidence](docs/evidence/pilot-aggregates.json).

<details>
<summary>Experimental server and research tools</summary>

The repository also contains an experimental single-process server (SQLite,
dashboard, completed-event adapters) and the benchmark tooling behind the
research above. Node.js 22.13+.

```sh
npm ci --ignore-scripts
npm test
node src/server.js provision acme
npm start
```

Open http://127.0.0.1:3000 and enter the generated organization key. Submit
normalized summaries with `POST /v1/runs` (see `example-run.json`) or
`POST /v1/events`. Verification is caller-attested. Never submit raw prompts or
confidential identifiers. Docker: `docker compose up -d` binds to loopback; do
not expose it publicly.

| Purpose                      | Command                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| Paired functional experiment | `NOETIVUS_ALLOW_DOCKER=1 node scripts/experiment.js DATASET MODEL file`                          |
| Comprehension experiment     | `node scripts/benchmark-repeat.js DATASET MODEL`                                                 |
| Single-session observability | `node scripts/observe-session.js claude-code\|claude-transcript\|codex SESSION.jsonl RATES.json` |
| Sandbox smoke test           | `node scripts/check-sandbox.js`                                                                  |
| Static module reachability   | `node scripts/review-reachability.js`                                                            |

Documentation: [review baseline](docs/REVIEW.md),
[architecture](docs/architecture.md), [validation runbook](docs/validation-runbook.md),
[adapters](docs/adapters.md), [historical notes](docs/history/README.md).

</details>

## The toolset

Five separate tools with one idea behind them: check the work before you trust it. Each shows its evidence, says what it does not know, and leaves the decision to a person.

| Tool | Question it answers | What it does |
|---|---|---|
| [spec-council](https://github.com/Cofson/spec-council) | Did we build what we meant, and what will it cost? | Turns an idea into a reviewed, locked spec, estimates the build, then checks the code against it |
| [code-council](https://github.com/Cofson/code-council) | What is wrong with this code? | Several AI reviewers with narrow roles, one merged report |
| **noetivus** (this repository) | Where do the tokens and money go, and did a change help? | Local Claude Code cost report with before/after comparison |
| [pq-council](https://github.com/Cofson/pq-council) | Who is ready for quantum computers, and what is the evidence? | Post-quantum readiness of crypto networks and financial institutions |
| [launch-risk-radar](https://github.com/Cofson/launch-risk-radar) | What is known, and not known, about this new token? | Self-hosted research scanner for token launches |

spec-council and noetivus also work together: spec-council estimates a build, noetivus measures what it really cost.

## License

[Apache License 2.0](LICENSE). See also [SECURITY.md](SECURITY.md),
[CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md). Built by [Filip Dimitrijević](https://github.com/Cofson).
