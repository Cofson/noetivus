# Contributing

Noetivus is an experimental private beta. Ask the maintainer for repository access. No public distribution license is granted by this document.

## Getting started

Use Node.js 24, npm, and optionally Ollama and Docker. Run npm ci --ignore-scripts, npm test, and npm audit --omit=dev. Read docs/architecture.md and docs/validation-runbook.md.

Create a focused branch and submit a PR describing the problem, design, tests, evidence and limitations. Keep default behavior conservative. Never commit credentials, private prompts, transcripts or proprietary source. Do not execute generated code on the host.

## Priority contributions

1. Independent functional benchmarks: 20–30 distinct real tasks with pinned provenance and executable tests. Distinguish API reconstruction from actual issue resolution.
2. Discount-like failures: investigate ambiguous contracts and retry overhead without tuning against hidden expected outputs.
3. Live Claude Code and Codex observation: verify token and cache accounting against real sessions; do not claim optimization savings from observation alone.
4. Independent security review: tenant boundaries, sandbox isolation, resource exhaustion and agent subprocess cleanup.

Feature freeze: prioritize evidence, reproducibility and defects. Discuss new features before implementing them. Preserve failed results and report all attempts. Do not promote policies without independent evidence.
