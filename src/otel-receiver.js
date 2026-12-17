// A minimal OTLP/HTTP JSON receiver for Claude Code's log events. It keeps
// only api_request events, minimized to token, cost, model, session and
// identity attributes (see claude-otel.js), and appends them to a file that
// claude-report --otel reads. No prompts, tool parameters or host details
// are stored, and identity attributes are stored as hashes by default. Metrics and traces are accepted and discarded, so an exporter
// configured for every signal does not log errors.
import { createServer } from "node:http";
import { appendFileSync } from "node:fs";
import { timingSafeEqual, createHash } from "node:crypto";
import { parseOtelLogs } from "./claude-otel.js";

const MAX_BODY = 10 * 1024 * 1024;
const IDENTITY = [
  "user.email",
  "user.account_uuid",
  "user.id",
  "organization.id",
];
const LOOPBACK = new Set(["127.0.0.1", "::1", "localhost"]);

const digest = (s) => createHash("sha256").update(String(s)).digest();
const sameToken = (a, b) => timingSafeEqual(digest(a), digest(b));

export function createReceiver({
  out,
  host = "127.0.0.1",
  token = null,
  keep = [],
  // Identity attributes are stored as hashes unless the operator opts out.
  keepIdentity = false,
} = {}) {
  if (!out) throw Error("An output file is required (--out FILE)");
  if (!LOOPBACK.has(host) && !token)
    throw Error(
      `Listening on ${host} exposes the receiver to the network: set a token (--token or NOETIVUS_OTEL_TOKEN), and send it from Claude Code with OTEL_EXPORTER_OTLP_HEADERS="Authorization=Bearer <token>".`,
    );
  const stats = { requests: 0, stored: 0, rejected: 0 };
  const reply = (res, code, body) => {
    res.writeHead(code, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const server = createServer((req, res) => {
    stats.requests++;
    if (req.method !== "POST") return reply(res, 405, { error: "POST only" });
    if (token) {
      const auth = String(req.headers.authorization ?? "");
      const given = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      if (!given || !sameToken(given, token)) {
        stats.rejected++;
        return reply(res, 401, { error: "Missing or wrong bearer token" });
      }
    }
    const path = (req.url ?? "").split("?")[0];
    if (!["/v1/logs", "/v1/metrics", "/v1/traces"].includes(path))
      return reply(res, 404, { error: "Unknown path" });
    const type = String(req.headers["content-type"] ?? "");
    if (!type.includes("json")) {
      stats.rejected++;
      return reply(res, 415, {
        error:
          "Only OTLP/HTTP JSON is supported. Set OTEL_EXPORTER_OTLP_LOGS_PROTOCOL=http/json in Claude Code.",
      });
    }
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        tooLarge = true;
        req.destroy();
      } else chunks.push(c);
    });
    req.on("close", () => {
      if (tooLarge && !res.headersSent) {
        stats.rejected++;
        reply(res, 413, { error: "Body too large" });
      }
    });
    req.on("end", () => {
      if (tooLarge) return;
      if (path !== "/v1/logs") return reply(res, 200, {});
      const { records } = parseOtelLogs(
        Buffer.concat(chunks).toString("utf8"),
        {
          keep,
        },
      );
      if (!keepIdentity)
        for (const r of records)
          for (const k of IDENTITY)
            if (r[k] != null)
              r[k] = "h:" + digest(r[k]).toString("hex").slice(0, 16);
      if (records.length)
        appendFileSync(
          out,
          records
            .map((attrs) => JSON.stringify({ event: "api_request", attrs }))
            .join("\n") + "\n",
          { mode: 0o600 },
        );
      stats.stored += records.length;
      reply(res, 200, {});
    });
  });
  return { server, stats };
}
