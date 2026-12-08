# Review baseline

Feature freeze: prioritize evidence and maintainability over new optimization infrastructure.

## Canonical experiment
Use scripts/experiment.js for paired functional evaluation without a preexisting
policy. Select file explicitly; use a fixed dataset of 20–30 real tasks with
executable tests and pinned repository revisions. Keep raw JSON locally and
publish sanitized reports with dataset hash, model digest, task count, both
success rates, regressions, total tokens including retries, and tokens per
verified success. Do not tune on the evaluation dataset. The existing examples
are smoke/pilot tasks, not a representative real-world benchmark.

## Cost accounting
scripts/session-cost.js estimates terminal-event cost using separate uncached,
cache-read, cache-write and output rates. Rates are supplied by the operator.
It is not a full session parser, invoice reconciliation or agent optimizer.

## Open review items
- Generate and commit npm lockfile using npm, then switch CI to npm ci.
- Format existing code and audit runtime reachability before deleting modules.
- Consolidate historical release notes and benchmark entrypoints after checking
  compatibility; retain historical evidence.
- Re-import original local benchmark JSON before publishing numerical claims.
- Collect real agent traces, identify repeated reads and large tool outputs.
- Validate on a representative real task corpus and real paid agent sessions.
- Review AST limitations and sandbox security.
No real experiment has been executed by this change.
