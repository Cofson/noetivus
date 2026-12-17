// Read Claude Code's OpenTelemetry api_request events and turn them into the
// same events claudeReport() reads from transcripts, so one analysis serves
// both sources. Claude Code's telemetry reference:
// https://code.claude.com/docs/en/monitoring-usage
//
// Accepted input, one JSON value per line (or one JSON document):
// - OTLP/JSON log exports (ExportLogsServiceRequest: resourceLogs[]), as
//   written by an OpenTelemetry Collector file exporter or sent with
//   OTEL_EXPORTER_OTLP_LOGS_PROTOCOL=http/json;
// - the minimized records written by scripts/otel-receive.js:
//   { "event": "api_request", "attrs": { ... } }.
import { createHash } from "node:crypto";

// Attributes kept from each api_request record. Everything else (prompts,
// tool parameters, host details) is dropped as soon as a record is read.
export const API_REQUEST_ATTRS = [
  "event.timestamp",
  "event.sequence",
  "session.id",
  "user.id",
  "user.email",
  "user.account_uuid",
  "organization.id",
  "app.version",
  "model",
  "cost_usd",
  "input_tokens",
  "output_tokens",
  "cache_read_tokens",
  "cache_creation_tokens",
  "cache_creation_5m_tokens",
  "cache_creation_1h_tokens",
  "request_id",
  "query_source",
  "speed",
];
// Resource attributes an admin sets with OTEL_RESOURCE_ATTRIBUTES to group
// users; kept by default. More can be named with --keep-attr.
export const GROUP_ATTRS = ["team.id", "department", "cost_center"];

const value = (v) => {
  if (!v || typeof v !== "object") return v;
  if ("stringValue" in v) return v.stringValue;
  if ("intValue" in v) return Number(v.intValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("boolValue" in v) return v.boolValue;
  return undefined;
};
const attrs = (list) =>
  Object.fromEntries(
    (Array.isArray(list) ? list : []).map((a) => [a.key, value(a.value)]),
  );

// The event name: "event.name" attribute ("api_request") or the record body
// ("claude_code.api_request").
const eventName = (record, a) => {
  const n = a["event.name"] ?? value(record.body) ?? "";
  return String(n).replace(/^claude_code\./, "");
};

// Keep only the listed attributes of an api_request record.
export function minimize(a, keep = []) {
  const out = {};
  for (const k of [...API_REQUEST_ATTRS, ...GROUP_ATTRS, ...keep])
    if (a[k] !== undefined && a[k] !== null && a[k] !== "") out[k] = a[k];
  return out;
}

// Parse text into minimized api_request attribute objects. Lines that are not
// JSON, or carry no api_request, are counted as skipped.
export function parseOtelLogs(text, { keep = [] } = {}) {
  const records = [];
  let skipped = 0;
  const take = (doc) => {
    if (doc?.event === "api_request" && doc.attrs) {
      records.push(minimize(doc.attrs, keep));
      return true;
    }
    let found = false;
    for (const rl of doc?.resourceLogs ?? []) {
      const resource = attrs(rl.resource?.attributes);
      for (const sl of rl.scopeLogs ?? [])
        for (const r of sl.logRecords ?? []) {
          const a = { ...resource, ...attrs(r.attributes) };
          if (eventName(r, a) !== "api_request") continue;
          if (a["event.timestamp"] == null && r.timeUnixNano)
            a["event.timestamp"] = new Date(
              Number(BigInt(r.timeUnixNano) / 1000000n),
            ).toISOString();
          records.push(minimize(a, keep));
          found = true;
        }
    }
    return found;
  };
  const trimmed = text.trim();
  if (!trimmed) return { records, skipped };
  // One JSON document (pretty-printed export) or one per line.
  try {
    const doc = JSON.parse(trimmed);
    for (const d of Array.isArray(doc) ? doc : [doc]) if (!take(d)) skipped++;
    return { records, skipped };
  } catch {
    // fall through to line by line
  }
  for (const line of trimmed.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      if (!take(JSON.parse(line))) skipped++;
    } catch {
      skipped++;
    }
  }
  return { records, skipped };
}

// The main conversation's query_source starts with repl_main_thread in an
// interactive session and is sdk in claude -p or the Agent SDK. Everything
// else (subagents, compaction, auxiliary requests) is reported like a
// transcript sidechain.
export const isMain = (source) =>
  typeof source !== "string" ||
  source.startsWith("repl_main_thread") ||
  source === "sdk";

const int = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

// Convert minimized records into transcript-like events for claudeReport().
// Each request becomes one assistant message; Claude Code's own cost_usd is
// summed per session into cost-state events, so the report's cost check
// compares our list-price estimate with Claude Code's.
export function otelToEvents(records) {
  const events = [];
  const totals = new Map(); // session -> { usd, t }
  let seq = 0;
  const sorted = [...records].sort((a, b) =>
    String(a["event.timestamp"]).localeCompare(String(b["event.timestamp"])),
  );
  for (const r of sorted) {
    const session = r["session.id"] ?? "unknown";
    const t = r["event.timestamp"];
    const source = r.query_source;
    const write = int(r.cache_creation_tokens);
    let write1h = int(r.cache_creation_1h_tokens);
    if (!write1h && r.cache_creation_5m_tokens != null)
      write1h = Math.max(0, write - int(r.cache_creation_5m_tokens));
    events.push({
      type: "assistant",
      sessionId: session,
      timestamp: t,
      isSidechain: !isMain(source),
      version: r["app.version"],
      // Compaction requests are logged here, unlike in transcripts.
      querySource: source,
      message: {
        id: r.request_id ?? `otel-${session}-${r["event.sequence"] ?? seq++}`,
        model: r.model ?? "unknown",
        content: [],
        usage: {
          input_tokens: int(r.input_tokens),
          output_tokens: int(r.output_tokens),
          cache_read_input_tokens: int(r.cache_read_tokens),
          cache_creation_input_tokens: write,
          cache_creation: { ephemeral_1h_input_tokens: write1h },
          ...(r.speed ? { speed: r.speed } : {}),
        },
      },
    });
    // Mark compactions so the report can attribute the rebuild that follows.
    if (source === "compact")
      events.push({
        type: "system",
        subtype: "compact_boundary",
        sessionId: session,
        timestamp: t,
      });
    if (Number.isFinite(Number(r.cost_usd))) {
      const prev = totals.get(session) ?? { usd: 0, t };
      totals.set(session, { usd: prev.usd + Number(r.cost_usd), t });
    }
  }
  for (const [session, { usd, t }] of totals)
    events.push({
      type: "cost-state",
      sessionId: session,
      timestamp: t,
      totalCostUSD: usd,
    });
  return events;
}

const short = (v) =>
  createHash("sha256").update(String(v)).digest("hex").slice(0, 8);

// Group key for team reports. "user": the best identity attribute present,
// hashed so no email or account id appears in output. Any other name is a
// resource attribute an admin set (team.id, department...), shown as is.
export function groupKey(record, by = "user") {
  if (by === "user") {
    const id =
      record["user.email"] ??
      record["user.account_uuid"] ??
      record["user.id"] ??
      null;
    return id == null ? "unknown" : "user-" + short(id);
  }
  const v = record[by];
  return v == null || v === "" ? "unknown" : String(v);
}

export function groupRecords(records, by = "user") {
  const groups = new Map();
  for (const r of records) {
    const k = groupKey(r, by);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  return groups;
}

// Cost by request category, from Claude Code's own cost_usd. Categories follow
// the query_source values in Claude Code's telemetry reference.
export function costBySource(records) {
  const cat = (s) =>
    isMain(s)
      ? "main"
      : s === "compact"
        ? "compaction"
        : s === "subagent" || String(s).startsWith("agent:")
          ? "subagent"
          : "auxiliary";
  const out = {};
  for (const r of records) {
    const k = cat(r.query_source);
    out[k] ??= { requests: 0, costUsd: 0 };
    out[k].requests++;
    if (Number.isFinite(Number(r.cost_usd)))
      out[k].costUsd += Number(r.cost_usd);
  }
  return out;
}
