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
Run `node scripts/observe-session.js codex SESSION.jsonl RATES.json` or use
`claude-code` for one Claude result. Supply operator pricing in USD per million
tokens with input, cachedRead, cacheWrite and output keys. The report aggregates
completed Codex turns, Claude Read calls and repeated exact paths, and supported
tool output byte counts. It does not retain paths or payloads in its report.
Byte counts are not token counts. Codex shell reads are not inferred.
Use only one session per file. This is offline observation, not optimization
or invoice reconciliation. Real CLI schema compatibility remains to be tested.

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
