# Architecture and compatibility

The server and CLI entrypoints are the supported runtime surface for this beta.
Seventeen modules that the static reachability report found reachable only
from tests (governance, audit store, PostgreSQL adapter, canary policy,
strategy evolution and related helpers) were removed together with their
tests. None had a runtime or script consumer; they remain in git history.
`node scripts/review-reachability.js` reports no test-only or unreferenced
modules after the removal.

## Benchmark families

- Functional evidence: scripts/experiment.js, verified-benchmark and verify-code.
- Comprehension evidence: benchmark-repeat and repository-benchmark.
- Historical smoke experiments: benchmark-coding, benchmark-levels,
  benchmark-ollama and benchmark-models. Do not pool their results with
  functional evidence.

The historical solve() verifier now delegates to the canonical Docker
verifier through an adapter. Per-case isolation replaces shared case state.
Historical benchmark entrypoints are retained; their scoring is not equivalent.

## Documentation

Use REVIEW.md, validation-runbook.md, private-beta.md, functional-runtime.md
and the root LIMITATIONS.md as current guides. Numbered beta notes and release
notes live in docs/history/ as records, not current operational instructions.

## Dataset reproducibility

scripts/generate-repository-benchmark.js builds comprehension tasks from the
live source files of this repository. Any change to those files (formatting,
refactoring, removals) changes the generated dataset and its token counts, so
results generated at different commits are not comparable. The removed
src/benchmark.js distractor was replaced with src/analytics.js. Record the
commit with every generated dataset.

## Evidence gates

The static reachability audit includes examples. It cannot prove absence of
external consumers or computed imports. Real agent traces, representative
functional tasks and independent security validation remain outstanding.
