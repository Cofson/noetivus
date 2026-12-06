# Beta architecture audit

Decision: keep one Node process, SQLite, one container and a simple browser UI. No external dependencies, separate frontend, queue, Kubernetes, vector database or multi-provider routing service. PostgreSQL adapter is experimental; do not operate two storage systems. SSO and distributed rate limiting are deferred for trusted private pilots, not declared complete.

Core workflow: completed agent event -> authenticated ingestion -> tenant-scoped metrics -> controlled paired benchmark -> human-reviewed optimization. Discovery is opt-in for one configured organization. No automatic production strategy promotion. Strategy modules are experimental library functions, not an autonomous runtime.

Risks: caller-attested verification, shared organization keys, no key rotation UI, no live coding benchmark, no independent security audit, no public hosting. Keep loopback binding or trusted private network with TLS termination. Back up SQLite with a consistent snapshot. Never submit secrets or confidential identifiers.

Acceptance: CI passes, run live benchmark locally, inspect both token and quality outcomes, test backup and restore before onboarding. Arithmetic fixtures are smoke tests only. No claim of savings or production readiness.
