# Limitations

- Private experimental beta; no representative paid-agent savings established.
- Context selection is not agent-loop optimization. AST support is conservative.
- Functional policy activation requires at least 20 distinct tasks per split; existing pilot is insufficient.
- Terminal-event cost estimates require operator-provided pricing and are not invoice reconciliation.
- Docker verification is not an independent security audit.
- Historical benchmark harnesses remain; their scoring is not equivalent to the functional harness.
- Comprehension datasets generated from live repository files are only comparable within one commit.
- Session observability is validated against fixtures, not against a broad sample of real CLI sessions.
- See [review baseline](docs/REVIEW.md) for the remaining validation work.
- `--branch` relies on the `gitBranch` field Claude Code writes on each user and assistant message (verified on Claude Code 2.1.346). Older transcripts without it cannot be filtered by branch; the report says so instead of guessing.
- Folder and branch filters attribute messages, not work: a session that switched branches is split by message, and cost of shared context before a switch stays with the earlier branch.
- `--otel` reads only `api_request` events: no tool output sizes, file reads or screenshots, and no folder or branch filters. Identity on API keys and cloud providers is `user.id` (per installation) unless `OTEL_RESOURCE_ATTRIBUTES` is set. Tested against the attribute names in Claude Code's telemetry reference, not yet against a live export.
