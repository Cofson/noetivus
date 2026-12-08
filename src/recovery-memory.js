import { DatabaseSync } from "node:sqlite";
export function openRecoveryMemory(path) {
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS recovery (model TEXT NOT NULL, version TEXT NOT NULL, mode TEXT NOT NULL, category TEXT NOT NULL, stage TEXT NOT NULL, attempts INTEGER NOT NULL, successes INTEGER NOT NULL, tokens INTEGER NOT NULL, PRIMARY KEY(model,version,mode,category,stage))",
  );
  const put = db.prepare(
    "INSERT INTO recovery VALUES (?,?,?,?,?,1,?,?) ON CONFLICT(model,version,mode,category,stage) DO UPDATE SET attempts=attempts+1,successes=successes+excluded.successes,tokens=tokens+excluded.tokens",
  );
  return {
    record(model, report) {
      db.exec("BEGIN");
      try {
        for (const pair of report.pairs)
          for (const mode of ["baseline", "candidate"]) {
            const a = pair[mode].attempts ?? [];
            for (let i = 1; i < a.length; i++) {
              const prev = a[i - 1],
                run = a[i];
              if (!prev.failureCategory || !run.modelVersion) continue;
              put.run(
                model,
                run.modelVersion,
                mode,
                prev.failureCategory,
                run.recoveryStage,
                Number(run.verified),
                run.tokens,
              );
            }
          }
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    summary() {
      return db
        .prepare(
          "SELECT * FROM recovery ORDER BY model,version,mode,category,stage",
        )
        .all();
    },
    close() {
      db.close();
    },
  };
}
