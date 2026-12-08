import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes } from "node:crypto";
export const hash = (s) => createHash("sha256").update(s).digest("hex");
export function open(path = ":memory:") {
  const db = new DatabaseSync(path);
  db.exec(
    `PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS organizations(id TEXT PRIMARY KEY, key_hash TEXT UNIQUE NOT NULL); CREATE TABLE IF NOT EXISTS runs(org TEXT NOT NULL REFERENCES organizations(id), id TEXT NOT NULL, project TEXT NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL, version TEXT NOT NULL, agent TEXT NOT NULL, agent_version TEXT NOT NULL, task_type TEXT NOT NULL, strategy TEXT NOT NULL, input_tokens INTEGER NOT NULL, output_tokens INTEGER NOT NULL, cached_tokens INTEGER NOT NULL, cost_micros INTEGER, duration_ms INTEGER NOT NULL, retries INTEGER NOT NULL, success INTEGER NOT NULL, verified INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(org,id));`,
  );
  return db;
}
export function provision(db, id) {
  const key = randomBytes(32).toString("hex");
  db.prepare("INSERT INTO organizations VALUES (?,?)").run(id, hash(key));
  return key;
}
export function authenticate(db, key) {
  return typeof key === "string"
    ? db.prepare("SELECT id FROM organizations WHERE key_hash=?").get(hash(key))
        ?.id
    : undefined;
}
const strings = [
  "id",
  "project",
  "provider",
  "model",
  "version",
  "agent",
  "agent_version",
  "task_type",
  "strategy",
];
const numbers = [
  "input_tokens",
  "output_tokens",
  "cached_tokens",
  "duration_ms",
  "retries",
];
export function ingest(db, org, r) {
  if (!r || typeof r !== "object" || Array.isArray(r))
    throw Error("Invalid run");
  for (const k of strings)
    if (typeof r[k] !== "string" || !r[k].trim() || r[k].length > 200)
      throw Error("Invalid " + k);
  for (const k of numbers)
    if (!Number.isSafeInteger(r[k]) || r[k] < 0) throw Error("Invalid " + k);
  if (r.cached_tokens > r.input_tokens)
    throw Error("Cached tokens exceed input");
  if (
    r.cost_micros != null &&
    (!Number.isSafeInteger(r.cost_micros) || r.cost_micros < 0)
  )
    throw Error("Invalid cost");
  if (typeof r.success !== "boolean" || typeof r.verified !== "boolean")
    throw Error("Invalid outcome");
  const values = [
    org,
    ...strings.map((k) => r[k]),
    r.input_tokens,
    r.output_tokens,
    r.cached_tokens,
    r.cost_micros ?? null,
    r.duration_ms,
    r.retries,
    +r.success,
    +r.verified,
  ];
  return db
    .prepare(
      `INSERT INTO runs(org,${strings.join(",")},input_tokens,output_tokens,cached_tokens,cost_micros,duration_ms,retries,success,verified) VALUES (${values.map(() => "?").join(",")}) ON CONFLICT(org,id) DO NOTHING`,
    )
    .run(...values).changes;
}
export function profiles(db, org) {
  return db
    .prepare(
      `SELECT provider,model,version,agent,agent_version,task_type,project,strategy,COUNT(*) runs, AVG(input_tokens+output_tokens) avg_tokens, AVG(retries) avg_retries, AVG(duration_ms) avg_duration_ms, SUM(success*verified) verified_successes, COUNT(cost_micros) priced_runs, SUM(cost_micros) cost_micros, CASE WHEN COUNT(cost_micros)=COUNT(*) THEN 1.0*SUM(cost_micros)/NULLIF(SUM(success*verified),0) END cost_per_verified_success_micros FROM runs WHERE org=? GROUP BY provider,model,version,agent,agent_version,task_type,project,strategy`,
    )
    .all(org);
}
export function candidates(rows, { minRuns = 20, minSuccess = 0.9 } = {}) {
  return rows
    .filter(
      (r) =>
        r.runs >= minRuns &&
        r.verified_successes / r.runs >= minSuccess &&
        r.cost_per_verified_success_micros != null,
    )
    .sort(
      (a, b) =>
        a.cost_per_verified_success_micros - b.cost_per_verified_success_micros,
    );
}
