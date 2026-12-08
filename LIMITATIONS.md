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
