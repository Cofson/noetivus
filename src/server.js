import { createServer } from "node:http";
import { open, provision, authenticate, ingest, profiles } from "./core.js";
import { agentSummary } from "./agent-summary.js";
import { projectAnalytics } from "./project-analytics.js";
import { summarize } from "./analytics.js";
import { dashboardHtml } from "./dashboard.js";
import { securityHeaders, createRateLimiter } from "./security.js";
import { readiness } from "./health.js";
import { initRegistry, listModels } from "./registry.js";
import { startScheduler } from "./scheduler.js";
import { discoveryCycle } from "./discovery-cycle.js";
const allow = createRateLimiter();
// Failed authentication is limited per client address before the key is
// checked, so key guessing and floods of invalid keys stay cheap to refuse.
// Behind a reverse proxy every client shares the proxy's address.
const authFailures = createRateLimiter({
  limit: Number(process.env.AUTH_FAILURE_LIMIT || 20),
});
const lockedOut = new Map(); // address -> time the lockout ends
const lockoutMs = 60000;
const db = open(process.env.DB_PATH || "noetivus.sqlite");
initRegistry(db);
if (process.argv[2] === "provision") {
  if (!process.argv[3]) throw Error("Organization ID required");
  console.log(provision(db, process.argv[3]));
  db.close();
} else {
  const discoveryOrg = process.env.DISCOVERY_ORG;
  if (
    discoveryOrg &&
    !db.prepare("SELECT id FROM organizations WHERE id=?").get(discoveryOrg)
  )
    throw Error("Unknown discovery organization");
  const stopDiscovery = discoveryOrg
    ? startScheduler(
        () =>
          discoveryCycle(db, discoveryOrg, {
            baseUrl: process.env.OLLAMA_URL || "http://127.0.0.1:11434",
          }),
        {
          intervalMs: Number(process.env.DISCOVERY_INTERVAL_MS || 60000),
          onError: () => console.error("Model discovery failed"),
        },
      )
    : async () => {};
  const server = createServer(async (req, res) => {
    for (const [k, v] of Object.entries(securityHeaders())) res.setHeader(k, v);
    const send = (status, data) => {
      res.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      if (req.url === "/" && req.method === "GET") {
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
        });
        return res.end(dashboardHtml());
      }
      if (req.url === "/health" && req.method === "GET")
        return send(200, { status: "ok" });
      if (req.url === "/ready" && req.method === "GET") {
        const state = readiness(db);
        return send(state.ready ? 200 : 503, state);
      }
      const address = req.socket.remoteAddress ?? "unknown";
      const now = Date.now();
      if ((lockedOut.get(address) ?? 0) > now)
        return send(429, { error: "Too many failed attempts" });
      const org = authenticate(
        db,
        req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1],
      );
      if (!org) {
        if (!authFailures(address)) {
          if (lockedOut.size >= 10000)
            for (const [k, until] of lockedOut)
              if (until <= now) lockedOut.delete(k);
          if (lockedOut.size < 10000) lockedOut.set(address, now + lockoutMs);
        }
        return send(401, { error: "Unauthorized" });
      }
      if (!allow(org)) return send(429, { error: "Rate limit exceeded" });
      if (req.url === "/v1/models" && req.method === "GET")
        return send(200, listModels(db, org));
      if (req.url === "/v1/profiles" && req.method === "GET")
        return send(200, profiles(db, org));
      if (req.url === "/v1/analytics/projects" && req.method === "GET")
        return send(200, projectAnalytics(profiles(db, org)));
      if (req.url === "/v1/analytics" && req.method === "GET")
        return send(200, summarize(profiles(db, org)));
      if (
        ["/v1/runs", "/v1/events"].includes(req.url) &&
        req.method === "POST"
      ) {
        try {
          let size = 0;
          const chunks = [];
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 65536) {
              send(413, { error: "Body too large" });
              return;
            }
            chunks.push(chunk);
          }
          const body = JSON.parse(Buffer.concat(chunks).toString());
          const run =
            req.url === "/v1/events"
              ? agentSummary(body.event, body.meta)
              : body;
          const inserted = ingest(db, org, run);
          return send(inserted ? 201 : 200, { inserted: !!inserted });
        } catch {
          return send(400, { error: "Invalid run" });
        }
      }
      return send(404, { error: "Not found" });
    } catch {
      if (!res.headersSent) send(500, { error: "Internal error" });
      else res.destroy();
    }
  });
  server.requestTimeout = 30000;
  server.headersTimeout = 10000;
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => {
      server.close(async () => {
        await stopDiscovery();
        db.close();
      });
    });
  server.listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || "127.0.0.1",
  );
}
