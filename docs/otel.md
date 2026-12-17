# Team report from OpenTelemetry

Claude Code can send one event per API request (`claude_code.api_request`)
with tokens, cost, model and session
([reference](https://code.claude.com/docs/en/monitoring-usage)). Noetivus
reads those events and prints the same report and recommendations as for
transcripts, per user or per team. Spec: `specs/otel-team-report.md`.

Use it when:

- the team already exports Claude Code telemetry to a collector, or
- developers should not each run the report and send files, or
- the team runs on Amazon Bedrock, Google Cloud's Agent Platform or Microsoft
  Foundry, where there is no Anthropic usage dashboard.

## 1. Collect events

**With an OpenTelemetry Collector**: add a `file` exporter in JSON format to
the logs pipeline and point Noetivus at the file it writes.

**Without a collector**: run the receiver on a machine the team can reach.

```sh
NOETIVUS_OTEL_TOKEN=$(openssl rand -hex 16) \
  node scripts/otel-receive.js --out events.jsonl --host 0.0.0.0
```

It listens on 127.0.0.1 unless `--host` is given, and then requires the token.
It keeps only `api_request` events, drops prompts, tool details and host
attributes, and stores user identities as hashes (`--keep-identity` to keep
them). Put it behind TLS (a reverse proxy) if it is reachable outside a
private network.

## 2. Point Claude Code at it

On each developer's machine, or once for everyone in
[managed settings](https://code.claude.com/docs/en/settings):

```sh
CLAUDE_CODE_ENABLE_TELEMETRY=1
OTEL_LOGS_EXPORTER=otlp
OTEL_EXPORTER_OTLP_LOGS_PROTOCOL=http/json
OTEL_EXPORTER_OTLP_LOGS_ENDPOINT=http://HOST:4318/v1/logs
OTEL_EXPORTER_OTLP_HEADERS="Authorization=Bearer <token>"
OTEL_RESOURCE_ATTRIBUTES=team.id=platform   # optional, for --group-by team.id
```

On API keys and cloud providers the only identity Claude Code sends is
`user.id`, which is per installation; set `OTEL_RESOURCE_ATTRIBUTES` per user
or per team if you need grouping you can read.

## 3. Report

```sh
node scripts/claude-report.js --otel events.jsonl --days 14 --group-by user --share team-before.json
# two weeks later, after one change
node scripts/claude-report.js --otel events.jsonl --days 14 --group-by user --share team-after.json
node scripts/claude-report.js --compare team-before.json team-after.json
```

Differences from transcript reports:

- Compaction and auxiliary requests are included with their real cost;
  transcripts do not log them. Expect telemetry totals to be higher.
- No tool output sizes, file reads or screenshots: telemetry does not carry
  them, so those recommendations do not appear.
- No `--cwd` or `--branch`: telemetry has no folder or branch.
