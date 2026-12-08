# Architecture and compatibility

The server and CLI entrypoints are the supported runtime surface for this beta.
Seventeen modules identified as test-only in the static reachability report
are isolated under src/experimental. Their previous import paths re-export
the implementations for compatibility. This is separation, not deletion.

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
and the root LIMITATIONS.md as current guides. Numbered beta notes and releases/
are historical records, not current operational instructions.

## Evidence gates

The static reachability audit includes examples. It cannot prove absence of
external consumers or computed imports. Real agent traces, representative
functional tasks and independent security validation remain outstanding.
