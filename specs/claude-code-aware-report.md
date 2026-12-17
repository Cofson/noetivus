---
id: claude-code-aware-report
title: Make the report aware of what Claude Code already does about cache cost
status: draft
version: 1
---

# Make the report aware of what Claude Code already does about cache cost

## Goal

Recent Claude Code versions handle part of the cost the report points at:

- **Idle compaction** (v2.1.290+, on by default): a session on the one-hour
  cache with at least 200k tokens of context is compacted shortly before the
  cache expires, so the next message re-caches a summary instead of the whole
  conversation. Source: https://code.claude.com/docs/en/settings-reference#idlecompaction
- `/usage` and the statusline `prompt_cache` object report cache hits, misses
  and the likely cause of the last miss. Source:
  https://code.claude.com/docs/en/statusline#prompt-cache-fields
- `/model` warns before a mid-conversation switch (v2.1.108).

The report still tells users to "start a new session after breaks", without
knowing whether their Claude Code version already does the equivalent. This
spec makes the report measure which cache rebuilds Claude Code's own features
should have prevented, which they could not (5-minute cache, short context,
old version), and why each rebuild happened. Recommendations then point at
Claude Code settings first (update, `idleCompaction`, `promptCacheTtl`) and at
habits second.

## Non-goals

- Re-implementing anything Claude Code already shows live (`/usage`, the
  statusline `prompt_cache` fields, resume cost estimates).
- Reading Claude Code's internal miss diagnosis: it is not in transcripts. The
  causes here are inferred from transcript data and labelled as such.
- Any network call. The report stays local and read-only.

## Requirements

- REQ-001: Record the Claude Code version of each session from the `version`
  field on transcript entries, and report the range of versions seen and how
  many sessions ran a version with idle compaction (2.1.290 or later).
  - A session's version is the highest one recorded in it.
  - Sessions with no version are counted as `unknown`, never as old or new.
- REQ-002: Classify every cache rebuild the report already detects by likely
  cause, in this order: `afterCompaction` (a compaction marker lies between
  the previous request and this one), `ttlExpired` (the gap is longer than
  the cache lifetime), `modelChanged` (the model differs from the previous
  request in the same chain), `unexplained`. Report count and USD per cause.
  - The previous request is taken from the same chain (main session or
    subagent), so a subagent's first request is not compared to the main one.
  - Rebuild detection itself is unchanged, so totals stay comparable with
    earlier version 3 reports.
- REQ-003: Split `ttlExpired` rebuilds by whether Claude Code's idle compaction
  applied: `eligible` (version 2.1.290+, one-hour cache, previous prompt at
  least 200k tokens), `oldVersion`, `fiveMinuteCache`, `belowThreshold`,
  `unknownVersion`. Report count and avoidable USD for each.
  - `eligible` rebuilds mean idle compaction was off, could not run (computer
    asleep, feature flags unavailable), or the threshold was raised.
- REQ-004: Count compactions that look like idle compactions: the last
  request before the marker is at least 50 minutes older than the marker.
  Marked as inferred in the JSON.
- REQ-005: Estimate what `promptCacheTtl: "1h"` would change for sessions on
  the five-minute cache: savings on `ttlExpired` rebuilds after gaps of up to
  one hour, minus the extra price of writing every main-session cache write at
  the one-hour rate. Report both sides and the net.
- REQ-006: Recommendations:
  - `update-claude-code` (high) when most avoidable `ttlExpired` cost is on
    sessions with `oldVersion` and a one-hour cache.
  - `idle-compaction-off` (high) when `eligible` rebuilds carry at least 5% of
    cost: check `idleCompaction` in `/config`, and that the computer stays
    awake.
  - `cache-ttl` (medium) when the REQ-005 net saving is positive and at least
    $1.
  - `idle-cache-rebuild` keeps its habit advice but names idle compaction
    when it already applies, so it does not repeat what Claude Code does.
  - `main-model` advises switching models at the start of a task, since a
    mid-session switch re-reads the history uncached.
- REQ-007: The text report prints a short "Claude Code" section with the
  version range, idle compactions and rebuild causes. The JSON contract
  documents `analysis.claudeCode` and the new `cacheRebuilds` fields; the
  change is additive, so `schema_version` stays 1.

## Open questions

- The exact transcript marker for an idle compaction is not documented;
  REQ-004 infers it from timing. If a later version writes an explicit
  trigger, prefer it.
