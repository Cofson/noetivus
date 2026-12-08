import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
export function taskFingerprint(t) {
  return createHash("sha256")
    .update(
      JSON.stringify([t.question, t.context.map((x) => [x.path, x.text])]),
    )
    .digest("hex");
}
export function chooseRecovery(rows, minTasks = 20) {
  const eligible = rows.filter(
    (r) =>
      r.tasks >= minTasks &&
      r.successes / r.tasks >= 0.8 &&
      r.tokens > 0 &&
      ["repair", "expand", "full"].includes(r.stage),
  );
  return (
    eligible.sort((a, b) => a.tokens / a.successes - b.tokens / b.successes)[0]
      ?.stage ?? null
  );
}
export function openRecoveryLearning(path) {
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS recovery_evidence (model TEXT, version TEXT, mode TEXT, task_type TEXT, fingerprint TEXT, category TEXT, stage TEXT, success INTEGER, tokens INTEGER, PRIMARY KEY(model,version,mode,task_type,fingerprint,category,stage))",
  );
  const insert = db.prepare(
    "INSERT OR IGNORE INTO recovery_evidence VALUES (?,?,?,?,?,?,?,?,?)",
  );
  return {
    record(model, tasks, report) {
      const map = new Map(tasks.map((t) => [t.id, t]));
      db.exec("BEGIN");
      try {
        for (const p of report.pairs) {
          const t = map.get(p.id);
          if (!t) throw Error("Unknown task");
          for (const mode of ["baseline", "candidate"]) {
            const a = p[mode].attempts ?? [];
            for (let i = 1; i < a.length; i++) {
              const run = a[i],
                category = a[i - 1].failureCategory;
              if (
                category &&
                run.modelVersion &&
                Number.isSafeInteger(run.tokens) &&
                run.tokens > 0
              )
                insert.run(
                  model,
                  run.modelVersion,
                  mode,
                  t.task_type ?? "unknown",
                  taskFingerprint(t),
                  category,
                  run.recoveryStage,
                  Number(run.verified),
                  run.tokens,
                );
            }
          }
        }
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    recommend({ model, version, mode, task, category }) {
      if (!task.task_type || !version) return null;
      return chooseRecovery(
        db
          .prepare(
            "SELECT stage,COUNT(*) AS tasks,SUM(success) AS successes,SUM(tokens) AS tokens FROM recovery_evidence WHERE model=? AND version=? AND mode=? AND task_type=? AND category=? AND fingerprint<>? GROUP BY stage",
          )
          .all(
            model,
            version,
            mode,
            task.task_type,
            category,
            taskFingerprint(task),
          ),
      );
    },
    close() {
      db.close();
    },
  };
}
