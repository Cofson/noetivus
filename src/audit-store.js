import { auditRecord } from "./governance.js";
export function initAudit(db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY,org TEXT NOT NULL REFERENCES organizations(id),actor TEXT NOT NULL,action TEXT NOT NULL,outcome TEXT NOT NULL,at TEXT NOT NULL)",
  );
}
export function appendAudit(db, event) {
  const r = auditRecord(event);
  db.prepare(
    "INSERT INTO audit_log(org,actor,action,outcome,at) VALUES (?,?,?,?,?)",
  ).run(r.org, r.actor, r.action, r.outcome, r.at);
}
export function readAudit(db, actor, org) {
  if (actor?.org !== org || actor.role !== "admin") throw Error("Unauthorized");
  return db
    .prepare(
      "SELECT actor,action,outcome,at FROM audit_log WHERE org=? ORDER BY id",
    )
    .all(org);
}
