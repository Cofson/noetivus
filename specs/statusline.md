---
id: statusline
title: Status line that prices Claude Code's own prompt cache numbers
status: draft
version: 1
---

# Status line that prices Claude Code's own prompt cache numbers

## Goal

Claude Code passes its prompt cache state to status line scripts: whether the
cache is warm, when it expires, and how many tokens the next request would
re-cache if it went cold (`prompt_cache`,
https://code.claude.com/docs/en/statusline#prompt-cache-fields). It shows
tokens, not dollars, and does not say when a cold resume is worth avoiding.
This spec adds a status line that prices those numbers and nothing else.

## Non-goals

- Live warnings through hooks, or any feature Claude Code already has:
  idle compaction, `/recap`, resume cost estimates, `/usage` pattern flags.
- Our own cache tracking: every figure comes from Claude Code's input.

## Requirements

- REQ-001: `scripts/statusline.js` reads Claude Code's status JSON on stdin and
  prints one line: session cost, cache state, context size.
- REQ-002: The re-cache price is `recache_tokens_if_cold` at the list price
  for cache writes of the session's model and the cache lifetime (`ttl`).
- REQ-003: While the cache is warm the line shows the time left; within 10
  minutes of expiry, and only if the re-cache would cost at least $0.50, it
  warns with the price. Once cold (or past `expires_at`) it shows what the
  next message costs and, above $0.50, that `/clear` is cheaper for a new
  task.
- REQ-004: When there is nothing reliable to price (no caching observed,
  `recache_tokens_if_cold` null after a compaction, unknown model) the line
  omits the price instead of guessing. Bad input prints an empty line.
- REQ-005: Colors only when `NO_COLOR` is not set.
