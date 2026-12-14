# Changelog

## Unreleased — stdout fix

- claude-report: wait for stdout to drain before exiting. On macOS, writes to
  a pipe are asynchronous, so a `--json` report over 64 KB read by another
  program (e.g. spec-council's estimate) was cut short and arrived as invalid
  JSON. Affects `--json`, `--compare`, `--help` and the "no messages" note.

## Unreleased — session filters (specs/session-filters.md)

- claude-report: `--cwd PATH` (repeatable) keeps only messages whose working
  folder is PATH or inside it; paths are resolved to real paths before
  comparing and are never written to output (REQ-001).
- claude-report: `--branch NAME` keeps only messages Claude Code recorded on
  that git branch (`gitBranch`, present on every user and assistant message in
  Claude Code 2.1.346); stops with an error if no message in range has the
  field (REQ-002).
- claude-report: `--since` and the new `--until` accept a date or an ISO 8601
  date-time with a time zone; a date-only `--until` is the end of that day,
  local time (REQ-003).
- claude-report `--json`: `schema_version`, `filters`, `window.until`, and a
  per-session list (`sessions`) when a filter is active; documented in
  docs/json-contract.md and pinned by a test. `--share` files never include the
  per-session list (REQ-004).
- Sessions that also have messages outside the filters are marked
  `partial: true`, and the text report says how many there were (REQ-005).

## Unreleased — review consolidation

- Separate functional policy evaluation and explicit activation.
- Reproducible paired functional experiment runner.
- Cache-aware terminal-event cost estimates.
- Commit npm lockfile and use npm ci in CI.
- Remove seventeen test-only modules (former src/experimental) and their tests.
- Move numbered beta, RC and release notes to docs/history/.
- Rewrite README around current evidence, entrypoints and documentation map.
- Session observability: Claude Code transcript mode, range- and edit-aware
  repeated-read detection, per-bucket cost shares.
- Prettier check in CI for JavaScript sources.
- claude-report: one-command Claude Code report over local transcripts with
  built-in per-model list prices (5m/1h cache writes, Haiku 5.5 long-prompt
  tier, fast mode, US-only multiplier), global deduplication of resumed
  sessions, tool output by tool, subagent share, signals and an anonymized
  share file. TESTERS.md describes the tester flow.
- claude-report recommendations: concrete actions with upper-bound savings
  (subagent and main model re-pricing, idle cache rebuilds priced as write
  minus read, cache churn, large contexts, tool output, re-reads).
- claude-report fixes from the first tester reports: image data in tool
  results is counted separately from text; Claude Code's own cost is compared
  only for sessions wholly inside the window; projects counted once per
  session; recommendations carry a confidence level and are ranked by it;
  idle-rebuild advice reflects the 1-hour cache; MCP-specific output advice;
  screenshot recommendation.
- claude-report: tool-output recommendation and signal require real volume
  (200 KB of text in total or a 100 KB single result), not only a large share.
- Security: failed authentication is limited per client address (20 a
  minute by default, AUTH_FAILURE_LIMIT), then a one-minute lockout refuses
  requests from that address before the key is checked.
- Security: run-agent-task runs Claude Code with read and search tools only,
  matching Codex's read-only sandbox, because task context comes from
  repositories and may carry injected instructions.
- Open source under the Apache License 2.0. README leads with the Claude Code
  report; CONTRIBUTING and SECURITY rewritten for a public repository.
- claude-report reads transcripts as a stream and keeps only what the report
  needs: 1.1 GB of transcripts now take about 200 MB of memory instead of
  1.9 GB, and files larger than the maximum string size no longer fail.
- claude-report runs on Node 18 and 20 as well as 22.
- claude-report --merge: team report from several developers' files, with
  per-member rows and per-member cost checks (opposite gaps no longer cancel).
- npm run bundle: single-file build (dist/noetivus-report.mjs, no
  dependencies) for developers without repository access. PILOT.md describes
  a three-week team pilot.
- claude-report compaction estimate: compaction requests are not logged with
  usage in transcripts. Each compaction marker is estimated as one uncached
  read of the context before it; the cost check shows our estimate with and
  without it. On one tester's data this closed most of a 16.6% gap.
- Idle-rebuild advice now leads with starting a new session after long breaks
  and reports a smaller figure for /compact, net of the compaction request.
- claude-report reconciliation: per whole session, our estimate next to
  Claude Code's own, with transcript files, compaction markers and detected
  restarts of Claude Code's cost counter (a resumed process starts again from
  zero; segmentsUsd adds the last value of each run). Printed as a cost check.
- PowerShell-specific tool output advice.
- claude-report schema version 3 (tool outputBytes is text only). --compare
  detects the measurement method from the tool rows, skips tool output when
  the methods differ and warns when report versions differ.
- Claude Code's own cost: latest cost-state by timestamp, else the largest
  cumulative value, instead of the last one in file order.
- --compare treats changes under 0.5% as unchanged; identical periods no
  longer report higher cost.
- README: shipping follow-up no longer described as a recovery run, which the
  evidence does not state; table checked against the aggregate JSON.
- claude-report --compare: before/after comparison normalized per session,
  message and tool call, with resolved and new recommendations and sample
  warnings.

## Historical development

The current package version is 1.0.0-beta.48. Earlier beta and RC documents are historical development notes, not evidence of a stable release. See `docs/history/` for the original records. No new release is declared by this consolidation.
