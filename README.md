# Noetivus

Intelligence, continuously refined.

B2B infrastructure for measuring the cost and effectiveness of AI-assisted software engineering across models and agents.

## Quick start

Requires Node.js 22.13 or newer. No external dependencies.

```sh
npm test
node src/server.js provision acme
npm start
```

Keep the generated organization bearer key private. Use `POST /v1/runs` to submit completed execution summaries and `GET /v1/profiles` to retrieve organization-scoped aggregates. See `example-run.json` for the schema. `cost_micros` is actual USD cost in millionths, or null when unavailable. Cached tokens are a subset of input tokens. `verified` means the submitting integration attests that independent acceptance checks were performed; the server does not verify them itself.

```sh
curl -X POST http://127.0.0.1:3000/v1/runs -H "Authorization: Bearer $ORG_KEY" -H 'Content-Type: application/json' --data-binary @example-run.json
curl http://127.0.0.1:3000/v1/profiles -H "Authorization: Bearer $ORG_KEY"
```

## Scope

The initial foundation stores normalized execution summaries, isolates tenants with scoped keys, deduplicates run IDs, and groups behavioral metrics by model version, agent version, project, task type and strategy. No source code or prompt fields are stored. Identifiers must not contain confidential content. Candidate selection is an offline heuristic, not a production policy or causal benchmark.

## Next milestones

Live provider integrations and trace ingestion; model discovery; controlled paired benchmarks; drift detection; versioned strategy registry; canary promotion and rollback. Keep benchmark and production telemetry separate. Compare identical tasks and environments, include optimizer overhead, and require quality gates before promotion.

## Deployment limitations

Local prototype only. Before external deployment add TLS, key rotation, rate limits, user identity and RBAC, audit logs, PostgreSQL migrations and operational monitoring. SQLite is used to keep the first iteration dependency-free. Offline execution adapters are available for Claude Code, Codex, Ollama and generic summaries. See [adapter documentation](docs/adapters.md). No live provider integrations or automatic learning jobs are included yet.
