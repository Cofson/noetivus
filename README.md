# Noetivus — Private Beta

Intelligence, continuously refined.

Measure AI engineering execution efficiency across models and agents. This private beta is for controlled evaluation, not a commercial or production-ready service.

## Quick start

Node.js 22.13+; install the pinned Acorn dependency.

```sh
npm install --ignore-scripts
npm test
node src/server.js provision acme
npm start
```

Open http://127.0.0.1:3000 and enter the generated organization key. Keep it private. Submit normalized summaries using POST /v1/runs (see example-run.json) or POST /v1/events. GET /v1/profiles, /v1/analytics and /v1/models require the organization bearer key. /ready checks local database readiness.

## Collect completed agent events

Set NOETIVUS_KEY and NOETIVUS_META (JSON with unique batch id, project, task_type, success and provider-specific metadata). Pipe completed JSONL events into `npm run collect`. See docs/adapters.md. Verification is caller-attested; the server does not independently verify submitted outcomes. Do not submit confidential identifiers or raw prompts.

## Model discovery and benchmarks

Set DISCOVERY_ORG to a provisioned organization and optionally OLLAMA_URL and DISCOVERY_INTERVAL_MS before starting the server. Discovery is disabled by default.

With a reachable Ollama instance and an installed model:

```sh
npm run benchmark -- examples/benchmark-tasks.json YOUR_MODEL
```

The included arithmetic tasks are smoke tests, not software engineering benchmarks. Reports include actual tokens and exact-match outcomes; do not interpret token reduction alone as a quality-preserving improvement.

## Local container

```sh
docker compose build
docker compose run --rm noetivus node src/server.js provision acme
docker compose up -d
```

The service binds to loopback through Compose and stores SQLite in a named volume. Do not expose it publicly. Remote private pilots require TLS and access controls.

## Scope and limitations

One process, SQLite, simple dashboard, completed-event adapters, opt-in discovery and paired benchmark runner. Strategy evolution and PostgreSQL adapters remain experimental modules; automatic strategy deployment, SSO, public hosting and independent security validation are not included. No representative paid-agent savings have been established. Local pilot measurements are not yet published as reproducible evidence. See [beta architecture audit](docs/beta-audit.md).

## Review and functional experiment

See [review baseline](docs/REVIEW.md). For a paired functional experiment without a preexisting policy, use `NOETIVUS_ALLOW_DOCKER=1 node scripts/experiment.js DATASET MODEL file`. For cache-aware terminal-event cost estimates, use `node scripts/session-cost.js EVENT_JSON RATES_JSON`.

## Development validation

See [current validation checklist](docs/beta27.md) and [consolidated beta validation](docs/beta20.md) for regression commands, holdout strategy evaluation and the optional restricted Docker smoke test. These are not production readiness evidence.

## Contributor and reviewer handoff

Development is feature-frozen pending independent review. See [CONTRIBUTING.md](CONTRIBUTING.md), [review handoff](docs/reviewer-handoff.md), [benchmark evidence](docs/benchmark-results.md), and [SECURITY.md](SECURITY.md). This is an experimental private beta, not a production release.
