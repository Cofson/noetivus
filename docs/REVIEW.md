# Review baseline

Feature freeze: prioritize evidence and maintainability.

## Completed maintenance
- Committed npm lockfile and reproducible CI installs.
- Formatted JavaScript source, scripts and tests.
- Central changelog and limitations.

## Canonical entrypoints
- Functional experiment: `scripts/experiment.js` (file strategy first).
- Historical comprehension experiments: `scripts/benchmark-repeat.js`.
- Sandbox smoke: `scripts/check-sandbox.js`.
- Agent terminal cost: `scripts/session-cost.js`.
- Offline session observability: `scripts/observe-session.js`.

Historical entrypoints remain compatible pending reachability review.

## Session observability
Run `node scripts/observe-session.js MODE SESSION.jsonl RATES.json` where MODE is:

- `claude-code`: one `claude -p --output-format stream-json` run (single result event).
- `claude-transcript`: a persisted interactive session from
  `~/.claude/projects/<project>/<session>.jsonl`. Usage is summed per API
  message id, because one message spans several transcript lines.
- `codex`: completed turns from `codex exec --json`.

Supply operator pricing in USD per million tokens with input, cachedRead,
cacheWrite and output keys. The report gives usage, estimated cost,
`tokenShare` and `costShare` per bucket (cached reads are a large share of
tokens but a small share of cost), tool calls, tool output bytes, and two read
counters: `repeatedReads` (same path and range read again with no edit in
between) and `readsAfterEdit` (expected re-reads after Edit/Write). Paths and
payloads are hashed or dropped, never reported. Byte counts are not token
counts. Codex shell reads are not inferred. A repeated read is a signal for
review, not proof that the tokens could have been saved.

`apiErrors` counts synthetic client-side error messages, which carry no usage
and are excluded. `reportedCostUsd` is the cost Claude Code recorded itself
(`total_cost_usd` on a result, the latest `cost-state` in a transcript); a
large gap from `cost.estimatedUsd` points to wrong rates or a parsing problem.

The transcript format is undocumented. Field names were checked against a real
Claude Code 2.1 transcript, but only from a failed (unauthenticated) run, so
token totals have not yet been compared with a real successful session. This is offline observation, not optimization or
invoice reconciliation.

## Evaluation protocol
Freeze 20–30 real tasks with pinned revisions, executable tests and a dataset
hash before evaluation. Keep tuning tasks separate. Run the canonical experiment
with Docker opt-in and a fixed model digest. Publish sanitized aggregate results
with success rates, regressions, all retry tokens and tokens per verified success.
Existing examples are pilots, not representative evidence.

## Remaining gates
- Runtime reachability audit before deleting modules.
- Historical harness and documentation consolidation.
- Re-import original benchmark JSON before publishing numerical claims.
- Collect actual agent sessions and validate the parser.
- Execute representative real-task benchmark.
- Independent sandbox and security review.
