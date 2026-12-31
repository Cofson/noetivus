# Noetivus: know the cost before you build

Open-source tools that put a price on Claude Code work: before a build (estimate), during it (budget guard) and after it (report). Everything runs on the user's machine. Apache-2.0, maintained by Filip Dimitrijević. Not affiliated with Anthropic.

Status: beta, Claude Code only. No savings are claimed yet.

## What it does

| Step | Tool | Result |
|---|---|---|
| Estimate | spec-council | Cost of building a spec with Claude Code, per requirement, as a P50/P90 range, before any code is written |
| Budget | spec-council | The user approves a budget; a guard tracks spend live and ends the build near the limit |
| Report | Noetivus | Where the tokens and money went (by model, cache type, tool and session), recommendations with upper bounds, before/after comparison |

## Who it is for

Developers and teams of any size using Claude Code, on seats (Pro, Max, Team, Enterprise) or on the API (Claude API, Bedrock, Google Cloud). On seats the dollar figures are API-equivalent: savings show up as quota that lasts longer. On the API they are the bill.

## What it does not do

- It does not call a model, send transcripts anywhere or change any settings. The report reads files Claude Code already keeps locally.
- It does not support agents other than Claude Code. Estimates for other agents return an error instead of borrowed figures.
- It does not guarantee savings. No before/after comparison has been completed yet.
- The budget guard protects against mistakes, not against an agent that deliberately works around it.

## Numbers, with their limits

- **Re-caching after breaks: 18% to 43% of cost.** Early tests with three developers. For all three, re-caching large sessions after breaks of more than an hour was the largest avoidable item. Upper bound, not a measured saving.
- **Cost shares across 5 calibration builds (December 2026):** output 49%, cache writes 30%, cached reads 21%, input under 1%.
- **Estimate calibration:** five real builds on Claude Code with Opus 5.5, $0.44 to $1.02 each. Session base about $0.46; XS and S requirements add almost nothing; about $0.10 per M requirement. Defaults are within 25% of all five builds. L, XL and large repositories are not represented yet.

## Try it

```sh
git clone https://github.com/Cofson/noetivus.git
cd noetivus
node scripts/claude-report.js --days 30
```

Node.js 18 or newer, no dependencies. Without real data: `node examples/demo-transcripts.js demo`, then `node scripts/claude-report.js demo --days 30`.

Estimate and budget (Claude Code plugin):

```text
/plugin marketplace add cofson/spec-council
/plugin install spec-council@cofson
/spec-council:build "<what to build>"
```

The build stops after the estimate until the user approves the cost.

## How to evaluate it

1. Read `scripts/claude-report.js`: one JavaScript file, no network calls.
2. Run the demo above and check that the report explains every figure.
3. Run it on real transcripts with `--json` and compare the totals with Claude Code's own cost estimate; the report includes this check per session.
4. Read [LIMITATIONS.md](https://github.com/Cofson/noetivus/blob/main/LIMITATIONS.md).

## Free readout

A 15-minute call on what one anonymized share file shows. Steps are in the [docs](https://noetivus.com/docs/index.md#free-15-minute-readout). Contact: filip@noetivus.com.

## More

- [Full docs](https://noetivus.com/docs/index.md)
- [Noetivus on GitHub](https://github.com/Cofson/noetivus)
- [spec-council on GitHub](https://github.com/Cofson/spec-council)
