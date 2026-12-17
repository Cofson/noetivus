import { basename } from "node:path";
import { createReceiver } from "../src/otel-receiver.js";

const usage = `Usage: node ${basename(process.argv[1] ?? "otel-receive.js")} --out FILE [options]

Receives Claude Code's OpenTelemetry log events over OTLP/HTTP (JSON) and
appends the api_request events, minimized to tokens, cost, model, session and
identity, to FILE. Read FILE with: node scripts/claude-report.js --otel FILE

Options:
  --out FILE        File to append to (required)
  --port N          Port (default 4318, the OTLP/HTTP default)
  --host HOST       Interface to listen on (default 127.0.0.1). Any other
                    host requires a token
  --token TOKEN     Require "Authorization: Bearer TOKEN"
                    (or set NOETIVUS_OTEL_TOKEN)
  --keep-attr KEY   Also keep this resource attribute (repeatable); team.id,
                    department and cost_center are kept by default
  --keep-identity   Store user.email, user.account_uuid, user.id and
                    organization.id as sent (default: stored as hashes)
  --help

On each developer's machine (or in managed settings):
  CLAUDE_CODE_ENABLE_TELEMETRY=1
  OTEL_LOGS_EXPORTER=otlp
  OTEL_EXPORTER_OTLP_LOGS_PROTOCOL=http/json
  OTEL_EXPORTER_OTLP_LOGS_ENDPOINT=http://HOST:PORT/v1/logs
  OTEL_EXPORTER_OTLP_HEADERS="Authorization=Bearer TOKEN"   (if a token is set)
  OTEL_RESOURCE_ATTRIBUTES=team.id=platform                (optional grouping)`;

const args = process.argv.slice(2);
const opt = {
  port: 4318,
  host: "127.0.0.1",
  keep: [],
  token: process.env.NOETIVUS_OTEL_TOKEN || null,
};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const next = () => {
    if (i + 1 >= args.length) throw Error("Missing value for " + a);
    return args[++i];
  };
  if (a === "--help" || a === "-h") {
    console.log(usage);
    process.exit(0);
  } else if (a === "--out") opt.out = next();
  else if (a === "--port") opt.port = Number(next());
  else if (a === "--host") opt.host = next();
  else if (a === "--token") opt.token = next();
  else if (a === "--keep-attr") opt.keep.push(next());
  else if (a === "--keep-identity") opt.keepIdentity = true;
  else throw Error("Unknown option " + a + "\n\n" + usage);
}
if (!opt.out) throw Error("--out FILE is required\n\n" + usage);

const { server, stats } = createReceiver(opt);
server.listen(opt.port, opt.host, () => {
  const { port } = server.address();
  console.log(
    `Listening on http://${opt.host}:${port}/v1/logs, appending api_request events to ${opt.out}` +
      (opt.token ? " (bearer token required)" : ""),
  );
});
const stop = () => {
  console.log(
    `Stopped. ${stats.stored} api_request events stored from ${stats.requests} requests (${stats.rejected} rejected).`,
  );
  server.close(() => process.exit(0));
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
