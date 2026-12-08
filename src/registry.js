export function initRegistry(db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS model_registry(org TEXT NOT NULL REFERENCES organizations(id),provider TEXT NOT NULL,model TEXT NOT NULL,version TEXT NOT NULL,seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(org,provider,model,version))",
  );
}
export function recordModels(db, org, models) {
  const q = db.prepare(
    "INSERT OR IGNORE INTO model_registry(org,provider,model,version) VALUES (?,?,?,?)",
  );
  for (const m of models) q.run(org, m.provider, m.model, m.version);
}
export function listModels(db, org) {
  return db
    .prepare(
      "SELECT provider,model,version,seen_at FROM model_registry WHERE org=?",
    )
    .all(org);
}
