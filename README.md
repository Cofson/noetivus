# Noetivus — Private Beta

Intelligence, continuously refined.

Noetivus measures how efficiently AI models and coding agents turn tokens into
verified results, and tests whether deterministic context selection can reduce
that cost without losing quality. This private beta is for controlled
evaluation, not a commercial or production-ready service. Development is
feature-frozen pending independent review.

## Current evidence (summary)

Full tables, caveats and aggregate JSON: [benchmark evidence](docs/benchmark-results.md).

| Pilot (local Ollama, small and partly synthetic) | Token change | Quality |
| --- | ---: | --- |
| Comprehension holdout, 3 models, 10 tasks × 2 repeats each | −49.70% | 60/60 both arms |
| Functional pilot, 3 models, pooled repeated runs | −53.29% | 28/48 → 36/48, **2 regressions** |
| Shipping follow-up (`functional-shipping-v2`) | **+22.98%** | 2/2 both arms |

What this shows: context selection can remove tokens in controlled tasks with
injected distractor files. What it does not show: savings on representative
tasks, savings in paid multi-step agent loops (Claude Code, Codex), or cost
savings once prompt caching is priced in. In the shipping follow-up the
candidate used more tokens than the baseline, so the pilot savings did not
carry over to that run. Raw pilot reports are private; the table matches the
aggregates in [docs/evidence](docs/evidence/pilot-aggregates.json).

## Quick start

Node.js 22.13+.

```sh
npm ci --ignore-scripts
npm test
node src/server.js provision acme
npm start
```

Open http://127.0.0.1:3000 and enter the generated organization key. Keep it
private. Submit normalized summaries with `POST /v1/runs` (see
`example-run.json`) or `POST /v1/events`. `GET /v1/profiles`, `/v1/analytics`,
`/v1/analytics/projects` and `/v1/models` require the organization bearer key.
`/ready` checks database readiness.

## Main entrypoints

| Purpose | Command |
| --- | --- |
| Claude Code token and cost report with recommendations (testers start here, see [TESTERS.md](TESTERS.md)) | `node scripts/claude-report.js --days 30 --share report.json` |
| Compare two periods (before and after a change) | `node scripts/claude-report.js --compare before.json after.json` |
| Team report from several developers' files (see [PILOT.md](PILOT.md)) | `node scripts/claude-report.js --merge dev-*.json --share team.json` |
| Single-file build for developers without repository access (Node 18+) | `npm run bundle` → `dist/noetivus-report.mjs` |
| Paired functional experiment | `NOETIVUS_ALLOW_DOCKER=1 node scripts/experiment.js DATASET MODEL file` |
| Comprehension experiment | `node scripts/benchmark-repeat.js DATASET MODEL` |
| Agent session observability | `node scripts/observe-session.js claude-code\|claude-transcript\|codex SESSION.jsonl RATES.json` |
| Cache-aware cost of one terminal event | `node scripts/session-cost.js EVENT.json RATES.json` |
| Sandbox smoke test | `node scripts/check-sandbox.js` |
| Static module reachability | `node scripts/review-reachability.js` |

Collect completed agent events by piping JSONL into `npm run collect` with
`NOETIVUS_KEY` and `NOETIVUS_META` set (see [adapters](docs/adapters.md)).
Verification is caller-attested: the server does not independently verify
submitted outcomes. Never submit raw prompts or confidential identifiers.

Model discovery is opt-in: set `DISCOVERY_ORG` (and optionally `OLLAMA_URL`,
`DISCOVERY_INTERVAL_MS`) before starting the server.

## Local container

```sh
docker compose build
docker compose run --rm noetivus node src/server.js provision acme
docker compose up -d
```

Compose binds to loopback and stores SQLite in a named volume. Do not expose it
publicly. Remote pilots require TLS and access controls.

## Documentation

- [Review baseline](docs/REVIEW.md) and [reviewer handoff](docs/reviewer-handoff.md)
- [Validation runbook](docs/validation-runbook.md) and [final validation gates](docs/final-validation-checklist.md)
- [Architecture](docs/architecture.md), [functional runtime](docs/functional-runtime.md), [functional policy](docs/functional-policy.md)
- [Private beta onboarding](docs/private-beta.md)
- [LIMITATIONS.md](LIMITATIONS.md), [SECURITY.md](SECURITY.md), [CONTRIBUTING.md](CONTRIBUTING.md), [CHANGELOG.md](CHANGELOG.md)
- [Historical development notes](docs/history/README.md): numbered beta and RC notes, kept as a record only

## Scope

One Node process, SQLite, a simple dashboard, completed-event adapters, opt-in
discovery, a paired benchmark runner and offline session observability. Not
included: automatic strategy deployment, agent-loop optimization, SSO, public
hosting, independent security review.
