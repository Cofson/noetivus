import { createHash } from "node:crypto";
import { createReadStream, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";
import { createInterface } from "node:readline";
import {
  CLAUDE_PRICES,
  PRICING_AS_OF,
  PRICING_SOURCE,
  messageCost,
} from "./claude-pricing.js";
import { recommend } from "./claude-recommendations.js";

// Aggregate report over persisted Claude Code transcripts.
// Output contains no paths, prompts, file contents, commands or project names:
// sessions and MCP servers are identified by short hashes only.

const WRITE_TOOLS = new Set(["Edit", "MultiEdit", "Write", "NotebookEdit"]);
const BUCKETS = ["input", "cacheWrite", "cachedRead", "output"];

// Claude Code versions, e.g. "2.1.352". Compared numerically per part.
const VERSION_RE = /^\d+(\.\d+)*$/;
export function compareVersions(a, b) {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d;
  }
  return 0;
}
// Claude Code features that change cache cost, with the version that added
// them. Sources: https://code.claude.com/docs/en/settings-reference#idlecompaction
// and https://code.claude.com/docs/en/statusline#prompt-cache-fields
export const CLAUDE_CODE_FEATURES = {
  idleCompaction: "2.1.290",
  promptCacheStats: "2.1.251",
};
// Idle compaction applies from this many tokens of context by default.
const IDLE_COMPACTION_THRESHOLD = 200000;
const short = (v) =>
  createHash("sha256").update(String(v)).digest("hex").slice(0, 8);

// Tolerant JSONL parsing: a corrupt or truncated line is counted, not fatal.
export function parseJsonl(text) {
  const events = [];
  let skipped = 0;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const e = JSON.parse(line);
      if (e && typeof e === "object") events.push(e);
      else skipped++;
    } catch {
      skipped++;
    }
  }
  return { events, skipped };
}

function toolLabel(name) {
  if (typeof name !== "string" || !name) return "unknown";
  // mcp__<server>__<tool>: server names can reveal internal systems.
  const m = name.match(/^mcp__(.+?)__/);
  return m ? "mcp:" + short(m[1]) : name;
}

// Text and images in a tool result are measured separately: base64 image data
// is large in bytes but costs a bounded number of tokens per image.
export function resultSize(content) {
  const size = { textBytes: 0, images: 0, imageBytes: 0 };
  const walk = (c) => {
    if (c == null) return;
    // Already measured by compactEvent().
    if (c.__size) {
      size.textBytes += c.__size.textBytes;
      size.images += c.__size.images;
      size.imageBytes += c.__size.imageBytes;
      return;
    }
    if (typeof c === "string") size.textBytes += Buffer.byteLength(c);
    else if (Array.isArray(c)) c.forEach(walk);
    else if (c.type === "text" && typeof c.text === "string")
      size.textBytes += Buffer.byteLength(c.text);
    else if (c.type === "image") {
      size.images++;
      size.imageBytes += String(c.source?.data ?? "").length;
    } else size.textBytes += Buffer.byteLength(JSON.stringify(c));
  };
  walk(content);
  return size;
}

// Keep only what claudeReport() reads: no prompts, responses, tool inputs
// beyond file paths and ranges, or tool output beyond its measured size.
// Large histories then fit in memory, and nothing sensitive is retained.
const INPUT_KEYS = ["file_path", "notebook_path", "offset", "limit"];
export function compactEvent(e) {
  if (!e || typeof e !== "object") return null;
  const base = {
    type: e.type,
    sessionId: e.sessionId ?? e.session_id,
    timestamp: e.timestamp,
    version: e.version,
  };
  if (e.type === "cost-state") return { ...base, totalCostUSD: e.totalCostUSD };
  if (e.type === "system")
    return e.subtype === "compact_boundary"
      ? {
          ...base,
          subtype: e.subtype,
          compactMetadata: e.compactMetadata
            ? { trigger: e.compactMetadata.trigger }
            : undefined,
        }
      : null;
  if (e.type !== "assistant" && e.type !== "user") return null;
  const out = {
    ...base,
    cwd: e.cwd,
    gitBranch: e.gitBranch,
    isSidechain: e.isSidechain,
    isApiErrorMessage: e.isApiErrorMessage,
    isCompactSummary: e.isCompactSummary,
  };
  const m = e.message;
  if (m && typeof m === "object") {
    const content = [];
    for (const c of Array.isArray(m.content) ? m.content : []) {
      if (c?.type === "tool_use") {
        const input = {};
        for (const k of INPUT_KEYS)
          if (c.input?.[k] != null) input[k] = c.input[k];
        content.push({ type: "tool_use", id: c.id, name: c.name, input });
      } else if (c?.type === "tool_result")
        content.push({
          type: "tool_result",
          tool_use_id: c.tool_use_id,
          content: { __size: resultSize(c.content) },
        });
    }
    out.message = { id: m.id, model: m.model, usage: m.usage, content };
  }
  return out;
}

// Stream a transcript line by line, compacting as it goes. Handles files
// larger than the maximum string length and very long single lines.
export async function readJsonlFile(path) {
  const events = [];
  let skipped = 0;
  const lines = createInterface({
    input: createReadStream(path, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });
  for await (const line of lines) {
    if (!line.trim()) continue;
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      skipped++;
      continue;
    }
    if (!e || typeof e !== "object") {
      skipped++;
      continue;
    }
    const c = compactEvent(e);
    if (c) events.push(c);
  }
  return { events, skipped };
}

function failed(e) {
  return e.isApiErrorMessage === true || e.message?.model === "<synthetic>";
}

function zero() {
  return Object.fromEntries(BUCKETS.map((k) => [k, 0]));
}

function shares(values) {
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, total ? v / total : 0]),
  );
}

function usageTokens(u) {
  const n = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
  return {
    input: n(u.input_tokens),
    cacheWrite: n(u.cache_creation_input_tokens),
    cachedRead: n(u.cache_read_input_tokens),
    output: n(u.output_tokens),
  };
}

export const SCHEMA_VERSION = 1;

// Real path when the folder still exists, otherwise the resolved path.
const realCache = new Map();
function realPath(p) {
  if (!realCache.has(p)) {
    let r;
    try {
      r = realpathSync(p);
    } catch {
      r = resolve(p);
    }
    realCache.set(p, r);
  }
  return realCache.get(p);
}

// REQ-003: a date (YYYY-MM-DD) or an ISO 8601 date-time with a time zone.
// A date-only "until" means the end of that day in the local time zone.
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
export function parseWindowTime(value, which = "since") {
  const v = String(value);
  if (DATE_ONLY.test(v)) {
    if (which === "until") {
      const [y, m, d] = v.split("-").map(Number);
      const t = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
      if (Number.isFinite(t)) return t;
    } else {
      const t = Date.parse(v);
      if (Number.isFinite(t)) return t;
    }
  } else if (DATE_TIME.test(v)) {
    const t = Date.parse(v);
    if (Number.isFinite(t)) return t;
  }
  throw Error(
    `Invalid ${which} "${v}": use YYYY-MM-DD or an ISO 8601 date-time with a time zone, e.g. 2026-12-14T21:00:00+01:00`,
  );
}

// files: [{ events }] in any order. Resumed sessions copy earlier messages into
// new transcript files, so messages and tool calls are deduplicated globally.
export function claudeReport(
  files,
  {
    since = null,
    until = null,
    cwds = null,
    branch = null,
    prices = CLAUDE_PRICES,
    // OpenTelemetry input logs compaction requests with their usage, so they
    // are already priced: count compactions but do not estimate them again.
    compactionsLogged = false,
  } = {},
) {
  const sinceMs = since ? parseWindowTime(since, "since") : null;
  const untilMs = until ? parseWindowTime(until, "until") : null;
  const inWindow = (e) => {
    if (sinceMs === null && untilMs === null) return true;
    const t = Date.parse(e.timestamp);
    if (!Number.isFinite(t)) return false;
    return (
      (sinceMs === null || t >= sinceMs) && (untilMs === null || t <= untilMs)
    );
  };
  // Folder and branch filters (REQ-001, REQ-002 of specs/session-filters.md).
  // Paths are compared before anything is hashed; no raw path is kept.
  const roots = cwds?.length ? cwds.map(realPath) : null;
  const inFolder = (e) => {
    if (!roots) return true;
    if (typeof e.cwd !== "string" || !e.cwd) return false;
    const c = realPath(e.cwd);
    return roots.some(
      (r) => c === r || c.startsWith(r.endsWith(sep) ? r : r + sep),
    );
  };
  let branchSeen = false;
  const onBranch = (e) => {
    if (branch == null) return true;
    if (typeof e.gitBranch === "string") branchSeen = true;
    return e.gitBranch === branch;
  };
  const filtered = roots !== null || branch != null || untilMs !== null;

  const messages = new Map(); // message id -> {model, usage, session, sidechain, time}
  const toolUses = new Map(); // tool_use id -> {name, session, input, time, order}
  const toolResults = new Map(); // tool_use id -> resultSize()
  const reportedCost = new Map(); // session -> { usd, t } of the latest cost-state
  const sessionCwd = new Map(); // session -> first working directory (hashed)
  const partial = new Set(); // sessions with messages outside the window
  let apiErrors = 0,
    order = 0;

  // Per-session facts for reconciling our estimate with Claude Code's own.
  const diag = new Map(); // session -> { files, costStates, compactions }
  const diagFor = (session) => {
    if (!diag.has(session))
      diag.set(session, {
        files: new Set(),
        costStates: [],
        compactions: 0,
        compactionTimes: [],
        version: null, // highest Claude Code version seen
      });
    return diag.get(session);
  };

  for (const [fileIndex, { events }] of files.entries()) {
    for (const e of events) {
      const session = e.sessionId ?? e.session_id ?? null;
      if (session) diagFor(session).files.add(fileIndex);
      if (
        session &&
        typeof e.version === "string" &&
        VERSION_RE.test(e.version)
      ) {
        const d = diagFor(session);
        if (!d.version || compareVersions(e.version, d.version) > 0)
          d.version = e.version;
      }
      // Best effort: compaction markers written by recent Claude Code versions.
      if (
        session &&
        ((e.type === "system" && e.subtype === "compact_boundary") ||
          e.isCompactSummary === true)
      ) {
        diagFor(session).compactions++;
        diagFor(session).compactionTimes.push(Date.parse(e.timestamp));
      }
      if (
        e.type === "cost-state" &&
        session &&
        Number.isFinite(e.totalCostUSD)
      ) {
        // Files are read in directory order, not time order. Keep the entry
        // with the latest timestamp; without timestamps keep the largest
        // value, since the figure is cumulative within a session.
        const prev = reportedCost.get(session);
        const t = Date.parse(e.timestamp);
        const later =
          !prev ||
          (Number.isFinite(t) && Number.isFinite(prev.t)
            ? t > prev.t
            : e.totalCostUSD > prev.usd);
        if (later) reportedCost.set(session, { usd: e.totalCostUSD, t });
        diagFor(session).costStates.push({ usd: e.totalCostUSD, t });
      }
      if (!["assistant", "user"].includes(e.type)) continue;
      // Evaluate every filter so branchSeen reflects all candidate messages.
      const okTime = inWindow(e);
      const okFolder = inFolder(e);
      const okBranch = okTime && okFolder ? onBranch(e) : branch == null;
      if (!okTime || !okFolder || !okBranch) {
        if (session) partial.add(session);
        continue;
      }
      if (typeof e.cwd === "string" && !sessionCwd.has(session))
        sessionCwd.set(session, short(e.cwd));
      if (e.type === "assistant" && failed(e)) {
        apiErrors++;
        continue;
      }
      const content = Array.isArray(e.message?.content)
        ? e.message.content
        : [];
      if (e.type === "assistant") {
        const id = e.message?.id;
        const usage = e.message?.usage;
        if (typeof id === "string" && id && usage) {
          const prev = messages.get(id);
          // Keep the largest value per field: early lines may be partial.
          const merged = prev
            ? {
                ...prev,
                raw: Object.fromEntries(
                  Object.entries({ ...prev.raw, ...usage }).map(([k, v]) => [
                    k,
                    Number.isSafeInteger(v) && Number.isSafeInteger(prev.raw[k])
                      ? Math.max(v, prev.raw[k])
                      : v,
                  ]),
                ),
              }
            : {
                model: e.message.model ?? "unknown",
                raw: usage,
                session,
                sidechain: e.isSidechain === true,
                time: e.timestamp,
              };
          merged.tokens = usageTokens(merged.raw);
          messages.set(id, merged);
        }
        for (const item of content) {
          if (item?.type !== "tool_use" || typeof item.id !== "string")
            continue;
          if (!toolUses.has(item.id))
            toolUses.set(item.id, {
              name: item.name,
              session,
              input: item.input,
              order: order++,
            });
        }
      } else {
        for (const item of content) {
          if (
            item?.type !== "tool_result" ||
            typeof item.tool_use_id !== "string"
          )
            continue;
          if (!toolResults.has(item.tool_use_id))
            toolResults.set(item.tool_use_id, resultSize(item.content));
        }
      }
    }
  }

  if (branch != null && !branchSeen)
    throw Error(
      "--branch was given, but no message in range records a git branch. " +
        "Claude Code writes gitBranch on each message in recent versions; " +
        "these transcripts may be older, or were not started inside a git repository.",
    );

  // Costs.
  const tokens = zero();
  const usd = zero();
  const byModel = new Map();
  const bySession = new Map();
  const unpriced = new Set();
  let unpricedMessages = 0,
    subagentUsd = 0,
    subagentMessages = 0;
  for (const m of messages.values()) {
    for (const k of BUCKETS) tokens[k] += m.tokens[k];
    const cost = messageCost(m.model, m.raw, prices);
    const model = cost?.key ?? m.model;
    const row = byModel.get(model) ?? {
      model,
      messages: 0,
      costUsd: 0,
      priced: !!cost,
    };
    row.messages++;
    const s = bySession.get(m.session) ?? {
      id: short(m.session ?? "unknown"),
      start: m.time,
      end: m.time,
      messages: 0,
      costUsd: 0,
      toolCalls: 0,
      tokens: zero(),
    };
    s.messages++;
    for (const k of BUCKETS) s.tokens[k] += m.tokens[k];
    if (m.time && (!s.start || m.time < s.start)) s.start = m.time;
    if (m.time && (!s.end || m.time > s.end)) s.end = m.time;
    if (!cost) {
      unpricedMessages++;
      unpriced.add(m.model);
    } else {
      for (const k of BUCKETS) usd[k] += cost.usd[k];
      row.costUsd += cost.total;
      s.costUsd += cost.total;
      if (m.sidechain) subagentUsd += cost.total;
    }
    if (m.sidechain) subagentMessages++;
    byModel.set(model, row);
    bySession.set(m.session, s);
  }
  const totalUsd = BUCKETS.reduce((a, k) => a + usd[k], 0);

  // Analysis used by recommendations and comparisons.
  const priced = [...messages.values()].map((m) => ({
    ...m,
    cost: messageCost(m.model, m.raw, prices),
    prompt: m.tokens.input + m.tokens.cacheWrite + m.tokens.cachedRead,
  }));
  const percentile = (values, q) => {
    if (!values.length) return null;
    const v = [...values].sort((a, b) => a - b);
    return v[Math.min(v.length - 1, Math.floor(q * v.length))];
  };
  const prompts = priced.map((m) => m.prompt);

  // Cache rebuilds: most of a sizeable prompt written to cache again after the
  // session's first request. After an idle gap longer than the cache lifetime
  // the rebuild is caused by the pause; the avoidable part is the difference
  // between the write price and the read price of the same tokens.
  // Compaction is a separate request that is not logged with usage in the
  // transcript. Estimate it as one uncached read of the context it compacted
  // (the prompt of the last request before the marker), at that model's base
  // input price. Matched one tester's data closely; still an estimate.
  const fullRead = (m) =>
    messageCost(
      m.model,
      { input_tokens: m.prompt, inference_geo: m.raw.inference_geo },
      prices,
    )?.total ?? 0;
  const asReadUsd = (m, tokens) =>
    messageCost(
      m.model,
      { cache_read_input_tokens: tokens, inference_geo: m.raw.inference_geo },
      prices,
    )?.total ?? 0;
  const versionOf = (session) => diag.get(session)?.version ?? null;
  const hasFeature = (session, feature) => {
    const v = versionOf(session);
    return v ? compareVersions(v, CLAUDE_CODE_FEATURES[feature]) >= 0 : null;
  };
  const bucket = () => ({ count: 0, costUsd: 0, avoidableUsd: 0 });
  const rebuilds = {
    // If the user ran /compact before each break instead of starting fresh:
    // savings net of the compaction request itself.
    netIfCompactUsd: 0,
    count: 0,
    afterIdle: 0,
    oneHourCache: 0,
    costUsd: 0,
    avoidableUsd: 0,
    // Likely cause of each rebuild, inferred from transcript data. Claude
    // Code's own miss diagnosis is not written to transcripts.
    causes: {
      afterCompaction: bucket(),
      ttlExpired: bucket(),
      modelChanged: bucket(),
      unexplained: bucket(),
    },
    // ttlExpired rebuilds by whether Claude Code's idle compaction applied.
    idleCompaction: {
      eligible: bucket(),
      oldVersion: bucket(),
      fiveMinuteCache: bucket(),
      belowThreshold: bucket(),
      unknownVersion: bucket(),
    },
  };
  // What promptCacheTtl "1h" would change on the five-minute cache.
  const ttlWhatIf = {
    sessions: 0,
    rebuildsCovered: 0,
    savingsUsd: 0,
    extraWriteUsd: 0,
    netUsd: 0,
  };
  const perSession = new Map();
  for (const m of priced) {
    if (!perSession.has(m.session)) perSession.set(m.session, []);
    perSession.get(m.session).push(m);
  }
  const fiveMinuteSessions = new Set();
  for (const [session, list] of perSession) {
    list.sort((a, b) => String(a.time).localeCompare(String(b.time)));
    const marks = (diag.get(session)?.compactionTimes ?? []).filter(
      Number.isFinite,
    );
    // Main-session cache writes at the five-minute rate, priced again at the
    // one-hour rate: the cost side of switching to promptCacheTtl "1h".
    for (const m of list) {
      if (m.sidechain || !m.cost || !m.tokens.cacheWrite) continue;
      const oneHour = m.raw.cache_creation?.ephemeral_1h_input_tokens ?? 0;
      if (oneHour >= m.tokens.cacheWrite) continue;
      fiveMinuteSessions.add(session);
      const asHour = messageCost(
        m.model,
        {
          ...m.raw,
          cache_creation: { ephemeral_1h_input_tokens: m.tokens.cacheWrite },
        },
        prices,
      );
      if (asHour) ttlWhatIf.extraWriteUsd += asHour.total - m.cost.total;
    }
    for (let i = 1; i < list.length; i++) {
      const m = list[i];
      if (!m.cost || m.prompt < 20000 || m.tokens.cacheWrite < 0.5 * m.prompt)
        continue;
      rebuilds.count++;
      rebuilds.costUsd += m.cost.usd.cacheWrite;
      const gap = Date.parse(m.time) - Date.parse(list[i - 1].time);
      const oneHour =
        (m.raw.cache_creation?.ephemeral_1h_input_tokens ?? 0) > 0;
      const avoid = Math.max(
        0,
        m.cost.usd.cacheWrite - asReadUsd(m, m.tokens.cacheWrite),
      );
      // Previous request in the same chain (main session or subagents).
      let prev = null;
      for (let j = i - 1; j >= 0; j--)
        if (list[j].sidechain === m.sidechain) {
          prev = list[j];
          break;
        }
      const prevT = Date.parse(prev?.time ?? list[i - 1].time);
      const t = Date.parse(m.time);
      const ttlMs = oneHour ? 3600e3 : 300e3;
      let cause;
      if (marks.some((c) => c > prevT && c <= t)) cause = "afterCompaction";
      else if (Number.isFinite(gap) && gap > ttlMs) cause = "ttlExpired";
      else if (prev && prev.model !== m.model) cause = "modelChanged";
      else cause = "unexplained";
      const c = rebuilds.causes[cause];
      c.count++;
      c.costUsd += m.cost.usd.cacheWrite;
      if (cause === "ttlExpired") c.avoidableUsd += avoid;

      if (cause === "ttlExpired") {
        rebuilds.afterIdle++;
        if (oneHour) rebuilds.oneHourCache++;
        rebuilds.avoidableUsd += avoid;
        rebuilds.netIfCompactUsd += Math.max(0, avoid - fullRead(list[i - 1]));
        const feature = hasFeature(session, "idleCompaction");
        const kind =
          feature === null
            ? "unknownVersion"
            : !oneHour
              ? "fiveMinuteCache"
              : !feature
                ? "oldVersion"
                : list[i - 1].prompt < IDLE_COMPACTION_THRESHOLD
                  ? "belowThreshold"
                  : "eligible";
        const k = rebuilds.idleCompaction[kind];
        k.count++;
        k.costUsd += m.cost.usd.cacheWrite;
        k.avoidableUsd += avoid;
        if (!oneHour && !m.sidechain && gap <= 3600e3) {
          ttlWhatIf.rebuildsCovered++;
          ttlWhatIf.savingsUsd += avoid;
        }
      }
    }
  }
  ttlWhatIf.sessions = fiveMinuteSessions.size;
  ttlWhatIf.netUsd = ttlWhatIf.savingsUsd - ttlWhatIf.extraWriteUsd;

  const compactionUsd = new Map(); // session -> estimated USD
  // idleInferred: the last request before the marker is at least 50 minutes
  // older than it, the pattern of Claude Code's idle compaction.
  const compactions = {
    count: 0,
    estimated: 0,
    estimatedUsd: 0,
    idleInferred: 0,
  };
  for (const [session, d] of diag) {
    if (!d.compactions || !bySession.has(session)) continue;
    const list = perSession.get(session) ?? [];
    let usdSum = 0;
    for (const t of d.compactionTimes) {
      compactions.count++;
      const before = Number.isFinite(t)
        ? list.filter((m) => Date.parse(m.time) <= t).at(-1)
        : null;
      if (!before) continue;
      if (t - Date.parse(before.time) >= 50 * 60e3) compactions.idleInferred++;
      compactions.estimated++;
      if (!compactionsLogged) usdSum += fullRead(before);
    }
    compactions.estimatedUsd += usdSum;
    compactionUsd.set(session, usdSum);
  }

  // What-if: the same token usage priced on a cheaper model. An upper bound on
  // savings that assumes equal token usage and equal quality, neither of which
  // is guaranteed.
  const premium = (key) => /^claude-(opus|fable|mythos)-/.test(key ?? "");
  const whatIf = (list, target) =>
    list.reduce((a, m) => {
      const alt = messageCost(target, m.raw, prices);
      return a + (alt ? m.cost.total - alt.total : 0);
    }, 0);
  const premiumMain = priced.filter(
    (m) => m.cost && premium(m.cost.key) && !m.sidechain,
  );
  const premiumSub = priced.filter(
    (m) => m.cost && premium(m.cost.key) && m.sidechain,
  );
  const analysis = {
    promptTokens: {
      p50: percentile(prompts, 0.5),
      p90: percentile(prompts, 0.9),
      max: prompts.length ? Math.max(...prompts) : null,
      over150k: prompts.filter((v) => v > 150000).length,
    },
    cacheRebuilds: rebuilds,
    compactions,
    claudeCode: (() => {
      const versions = [...bySession.keys()].map(versionOf);
      const known = versions.filter(Boolean).sort(compareVersions);
      return {
        minVersion: known[0] ?? null,
        maxVersion: known.at(-1) ?? null,
        sessions: versions.length,
        unknownVersion: versions.length - known.length,
        withIdleCompaction: known.filter(
          (v) => compareVersions(v, CLAUDE_CODE_FEATURES.idleCompaction) >= 0,
        ).length,
        features: CLAUDE_CODE_FEATURES,
      };
    })(),
    cacheTtlWhatIf: ttlWhatIf,
    premiumModel: {
      mainMessages: premiumMain.length,
      mainCostUsd: premiumMain.reduce((a, m) => a + m.cost.total, 0),
      mainSavingsIfSonnetUsd: whatIf(premiumMain, "claude-sonnet-5-5"),
      subagentMessages: premiumSub.length,
      subagentCostUsd: premiumSub.reduce((a, m) => a + m.cost.total, 0),
      subagentSavingsIfSonnetUsd: whatIf(premiumSub, "claude-sonnet-5-5"),
      subagentSavingsIfHaikuUsd: whatIf(premiumSub, "claude-haiku-5-5"),
    },
  };

  // Tools and reads, in original order per session.
  const tools = new Map();
  const reads = { calls: 0, repeated: 0, afterEdit: 0 };
  const state = new Map(); // session -> {seen: Map(pathHash -> Set(range)), changed: Set}
  for (const [id, t] of [...toolUses].sort((a, b) => a[1].order - b[1].order)) {
    const label = toolLabel(t.name);
    const row = tools.get(label) ?? {
      name: label,
      calls: 0,
      // Text output only; images are counted separately.
      outputBytes: 0,
      maxOutputBytes: 0,
      images: 0,
      imageBytes: 0,
    };
    const size = toolResults.get(id) ?? {
      textBytes: 0,
      images: 0,
      imageBytes: 0,
    };
    row.calls++;
    row.outputBytes += size.textBytes;
    row.maxOutputBytes = Math.max(row.maxOutputBytes, size.textBytes);
    row.images += size.images;
    row.imageBytes += size.imageBytes;
    tools.set(label, row);
    const s = bySession.get(t.session);
    if (s) s.toolCalls++;
    const st = state.get(t.session) ?? { seen: new Map(), changed: new Set() };
    state.set(t.session, st);
    const path = t.input?.file_path ?? t.input?.notebook_path;
    if (typeof path !== "string" || !path) continue;
    const key = short(path);
    if (t.name === "Read") {
      reads.calls++;
      const range = JSON.stringify([
        t.input.offset ?? null,
        t.input.limit ?? null,
      ]);
      const ranges = st.seen.get(key) ?? new Set();
      if (st.changed.has(key)) {
        reads.afterEdit++;
        st.changed.delete(key);
        ranges.clear();
      } else if (ranges.has(range)) reads.repeated++;
      ranges.add(range);
      st.seen.set(key, ranges);
    } else if (WRITE_TOOLS.has(t.name) && st.seen.has(key)) st.changed.add(key);
  }
  const toolRows = [...tools.values()].sort(
    (a, b) => b.outputBytes - a.outputBytes,
  );
  const toolBytes = toolRows.reduce((a, t) => a + t.outputBytes, 0);
  const sessions = [...bySession.values()].sort(
    (a, b) => b.costUsd - a.costUsd,
  );
  const partialIds = new Set(
    [...partial].filter((x) => bySession.has(x)).map((x) => short(x)),
  );
  const costShare = shares(usd);
  // Claude Code's own figure covers whole sessions. Compare it only for
  // sessions that lie entirely inside the window.
  const whole = [...reportedCost].filter(
    ([s]) => bySession.has(s) && !partial.has(s),
  );
  const reported = whole.reduce((a, [, v]) => a + v.usd, 0);
  const reportedScopeUsd = [...bySession]
    .filter(([s]) => whole.some(([w]) => w === s))
    .reduce((a, [, x]) => a + x.costUsd, 0);

  // Reconciliation per whole session. Claude Code's figure is cumulative per
  // running process; when it drops over time, a resumed process restarted it.
  // segmentsUsd adds the last value of each such run.
  const reconciliation = whole
    .map(([sessionId, rep]) => {
      const d = diag.get(sessionId) ?? {
        files: new Set(),
        costStates: [],
        compactions: 0,
      };
      const timed = d.costStates
        .filter((c) => Number.isFinite(c.t))
        .sort((a, b) => a.t - b.t);
      let segmentsUsd = null,
        resets = null;
      if (timed.length === d.costStates.length && timed.length) {
        segmentsUsd = 0;
        resets = 0;
        for (let i = 0; i < timed.length; i++) {
          const next = timed[i + 1];
          if (!next || next.usd < timed[i].usd) {
            segmentsUsd += timed[i].usd;
            if (next) resets++;
          }
        }
      }
      const ours = bySession.get(sessionId).costUsd;
      const compactUsd = compactionUsd.get(sessionId) ?? 0;
      const withCompactions = ours + compactUsd;
      return {
        id: short(sessionId),
        oursUsd: ours,
        reportedUsd: rep.usd,
        diffPct: rep.usd ? ((ours - rep.usd) / rep.usd) * 100 : null,
        segmentsUsd,
        resets,
        files: d.files.size,
        costStates: d.costStates.length,
        compactions: d.compactions,
        // Our estimate plus estimated compaction requests (not in transcripts).
        compactionEstUsd: compactUsd,
        oursWithCompactionsUsd: withCompactions,
        diffWithCompactionsPct: rep.usd
          ? ((withCompactions - rep.usd) / rep.usd) * 100
          : null,
        messages: bySession.get(sessionId).messages,
      };
    })
    .sort(
      (a, b) =>
        Math.abs(b.oursUsd - b.reportedUsd) -
        Math.abs(a.oursUsd - a.reportedUsd),
    );

  // Signals: heuristics that point at where to look. Not proof of waste.
  const signals = [];
  const pct = (x) => Math.round(x * 100) + "%";
  if (totalUsd > 0 && costShare.cacheWrite >= 0.25)
    signals.push({
      id: "cache-rebuild",
      text: `Cache writes are ${pct(costShare.cacheWrite)} of cost. Context is being re-cached often: long pauses beyond the cache lifetime, /clear or compaction, model switches, or changes to CLAUDE.md, tools or MCP servers mid-session.`,
    });
  if (reads.calls >= 10 && reads.repeated / reads.calls >= 0.1)
    signals.push({
      id: "repeated-reads",
      text: `${reads.repeated} of ${reads.calls} Read calls (${pct(reads.repeated / reads.calls)}) re-read the same file range with no edit in between.`,
    });
  if (
    toolBytes > 0 &&
    toolRows[0] &&
    toolRows[0].outputBytes / toolBytes >= 0.4 &&
    toolRows[0].outputBytes >= 200 * 1024
  )
    signals.push({
      id: "dominant-tool-output",
      text: `${toolRows[0].name} produced ${pct(toolRows[0].outputBytes / toolBytes)} of tool output bytes. Large tool outputs stay in context and are re-sent on later turns.`,
    });
  if (totalUsd > 0 && subagentUsd / totalUsd >= 0.3)
    signals.push({
      id: "subagent-share",
      text: `Subagents account for ${pct(subagentUsd / totalUsd)} of cost.`,
    });
  if (
    sessions.length >= 3 &&
    totalUsd > 0 &&
    sessions[0].costUsd / totalUsd >= 0.3
  )
    signals.push({
      id: "dominant-session",
      text: `One session (${sessions[0].id}) is ${pct(sessions[0].costUsd / totalUsd)} of cost.`,
    });
  if (unpricedMessages)
    signals.push({
      id: "unpriced",
      text: `${unpricedMessages} messages use models without built-in prices (${[...unpriced].join(", ")}); their cost is excluded.`,
    });

  const report = {
    kind: "noetivus-claude-report",
    // 3: tool outputBytes counts text only; images are counted separately.
    version: 3,
    // Version of the JSON contract in docs/json-contract.md.
    schema_version: SCHEMA_VERSION,
    pricing: { asOf: PRICING_AS_OF, source: PRICING_SOURCE },
    window: { since: since ?? null, until: until ?? null },
    // No raw paths: only how many folders were given; the branch is hashed.
    filters: {
      folders: roots ? roots.length : 0,
      branch: branch == null ? null : short(branch),
      since: since ?? null,
      until: until ?? null,
    },
    totals: {
      sessions: bySession.size,
      projects: new Set(sessionCwd.values()).size,
      partialSessions: [...partial].filter((s) => bySession.has(s)).length,
      messages: messages.size,
      apiErrors,
      toolCalls: toolUses.size,
      unpricedMessages,
    },
    tokens,
    costUsd: { ...usd, total: totalUsd },
    // Claude Code's own estimate and ours for the same whole sessions.
    reportedCostUsd: whole.length ? reported : null,
    reportedComparableUsd: whole.length ? reportedScopeUsd : null,
    reconciliation,
    tokenShare: shares(tokens),
    costShare,
    models: [...byModel.values()].sort((a, b) => b.costUsd - a.costUsd),
    tools: toolRows,
    reads,
    subagents: { messages: subagentMessages, costUsd: subagentUsd },
    analysis,
    topSessions: sessions.slice(0, 5).map((s) => ({
      id: s.id,
      date: typeof s.start === "string" ? s.start.slice(0, 10) : null,
      messages: s.messages,
      toolCalls: s.toolCalls,
      costUsd: s.costUsd,
    })),
    signals,
    ...(filtered
      ? {
          sessions: sessions.map((x) => ({
            id: x.id,
            first: x.start ?? null,
            last: x.end ?? null,
            messages: x.messages,
            toolCalls: x.toolCalls,
            tokens: x.tokens,
            costUsd: x.costUsd,
            partial: partialIds.has(x.id),
          })),
        }
      : {}),
    note: "API list-price estimate. On Pro, Max, Team and Enterprise seat plans this is API-equivalent usage, not an amount billed.",
  };
  report.recommendations = recommend(report);
  return report;
}
