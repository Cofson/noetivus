---
id: otel-team-report
title: Team report from Claude Code's own OpenTelemetry events
status: draft
version: 1
---

# Team report from Claude Code's own OpenTelemetry events

## Goal

Claude Code exports per-request token and cost data over OpenTelemetry
(`claude_code.api_request` events, documented at
https://code.claude.com/docs/en/monitoring-usage). Anthropic's dashboards show
who spent how much; they do not explain why, or what a team should change.
Teams on Amazon Bedrock, Google Cloud's Agent Platform or Microsoft Foundry have
no Anthropic dashboard at all, only telemetry.

This spec lets the existing report and recommendations run on that telemetry,
per user or per team, without every developer cloning the repository and
sending files. It also covers what transcripts miss: compaction and auxiliary
requests are logged in telemetry with their real usage and cost.

## Non-goals

- A hosted service, dashboard or database. Files in, report out, as today.
- OTLP protobuf or gRPC. Claude Code can send OTLP/HTTP JSON; that is enough.
- Metrics (`claude_code.cost.usage`, `claude_code.token.usage`): they are
  aggregated counters and lose the per-request detail the analysis needs.
- Tool output analysis: telemetry does not carry tool result sizes.

## Requirements

- REQ-001: `claude-report --otel FILE...` reads `api_request` events from
  OTLP/JSON log exports (one document, or one per line, as an OpenTelemetry
  Collector file exporter writes) and from files written by REQ-004, and
  prints the same report as for transcripts.
  - Each request becomes one priced message; the main conversation is
    `query_source` starting with `repl_main_thread`, or `sdk`; all other
    sources are reported like subagents.
  - Claude Code's own `cost_usd` is summed per session and used for the cost
    check, as `cost-state` lines are for transcripts.
  - Compaction requests (`query_source` = `compact`) are priced from their
    logged usage and are not estimated a second time.
- REQ-002: Only the attributes needed for the report are kept from each
  record: timestamp, session, identity, version, model, token counts,
  `cost_usd`, `request_id`, `query_source`, `speed`, and the grouping
  attributes `team.id`, `department`, `cost_center`. Prompts, tool details
  and host attributes are dropped when the file is read.
- REQ-003: `--group-by user` produces a team report with one member per user;
  user identities are hashed, so no email or account id appears in any
  output. `--group-by KEY` groups by a resource attribute an admin set with
  `OTEL_RESOURCE_ATTRIBUTES` (for example `team.id`), shown as is.
- REQ-004: `scripts/otel-receive.js` is a minimal OTLP/HTTP JSON receiver
  for teams without a collector. It appends minimized `api_request` events to
  a file.
  - Listens on 127.0.0.1 by default; any other interface requires a bearer
    token, compared in constant time.
  - Accepts JSON only (415 with the setting to change for protobuf), limits
    bodies to 10 MB, accepts and discards metrics and traces.
  - Stores identity attributes as hashes unless `--keep-identity` is given;
    the output file is created with mode 0600.
- REQ-005: The text report shows requests and Claude Code's `cost_usd` by
  source: main, subagent, compaction, auxiliary.

## Open questions

- `app.version` is off by default in telemetry; without it the Claude
  Code-aware analysis (specs/claude-code-aware-report.md) reports versions as
  unknown. Document the setting once confirmed.
