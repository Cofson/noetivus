---
id: session-filters
title: Session filters by repository, branch and time, for spec-council actual cost
status: locked
version: 1
locked_at: 2026-12-14
locked_hash: d4f7342822ace192
---

# Session filters by repository, branch and time

## Goal
spec-council's `actual` command (see `spec-council/specs/budgeted-build.md`, REQ-010) needs the Claude Code cost of one piece of work: the sessions in one repository, on one git branch, inside one time window. The report today covers every session in a period, filters only by date, and hashes the working directory, so this cannot be done. This spec adds the filters and a stable JSON contract, without changing what the report sends anywhere (nothing).

## Non-goals
- Any network call, model call or upload. The report stays local and read-only.
- Changing the anonymized `--share` format beyond adding the filter description.
- Attributing cost to individual requirements or commits.
- Live tracking during a session (hooks, statusline). Planned for v2.

## Requirements
- REQ-001: `--cwd PATH` keeps only sessions whose working directory is PATH or inside it; the option can be given several times (for worktrees).
  - Paths are resolved to absolute real paths before comparing, so `./x` and a symlink to `x` match the same sessions.
  - Filtering happens before working directories are hashed, and no raw path appears in any output.
- REQ-002: `--branch NAME` keeps only sessions recorded on that git branch, using the branch field in the transcript entries.
  - A session that switched branches counts only the messages recorded on the requested branch.
  - If the transcripts in range have no branch information, the report stops with a clear error instead of returning everything.
- REQ-003: `--since` and a new `--until` accept either a date (`YYYY-MM-DD`) or an ISO 8601 date-time with time zone.
  - A date-only `--until` means the end of that day in the local time zone.
  - Existing date-only `--since` behaviour is unchanged.
- REQ-004: With `--json`, the output contains a top-level `schema_version`, the active filters, and per-session totals (session id hash, first and last timestamp, tokens by type, cost at list price).
  - The JSON shape is documented in `docs/json-contract.md` and covered by a test that fails if a field is renamed or removed.
- REQ-005: The report flags sessions that matched the filters but also have messages outside them (other branch or outside the time window).
  - Each such session is marked `partial: true` in JSON, and the text summary says how many there were.

## Open questions
- Resolved (2026-12-14): the branch is in `gitBranch`, present on every `user` and `assistant` entry in Claude Code 2.1.346; recorded in LIMITATIONS.md.
- Resolved for now: worktrees are matched only when passed explicitly (`--cwd` is repeatable). spec-council's `actual` passes the worktree paths itself. Automatic `git worktree list` lookup can come later.
