import { DatabaseSync } from "node:sqlite";
import { modelKey } from "./model-policy.js";
export function openPolicyStore(path) {
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS local_policies (key TEXT PRIMARY KEY, strategy TEXT NOT NULL, evidence TEXT NOT NULL)",
  );
  return {
    save(identity, result) {
      const key = modelKey(identity),
        h = result.holdout?.find((x) => x.id === result.selected),
        t = result.training?.find((x) => x.id === result.selected);
      const valid = (x) =>
        x?.qualityGate === true &&
        x.regressions === 0 &&
        x.missingEvidenceCount === 0 &&
        Number.isFinite(x.tokenReduction) &&
        x.tokenReduction > 0 &&
        x.baselinePassed > 0 &&
        x.baselinePassed === x.candidatePassed;
      if (
        !key ||
        !["file", "chunk"].includes(result.selected) ||
        result.reason !== "validated" ||
        !valid(h) ||
        !valid(t)
      )
        throw Error("Unvalidated policy");
      db.prepare(
        "INSERT INTO local_policies VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET strategy=excluded.strategy,evidence=excluded.evidence",
      ).run(
        key,
        result.selected,
        JSON.stringify({
          training: t.tokenReduction,
          holdout: h.tokenReduction,
        }),
      );
    },
    get(identity) {
      const key = modelKey(identity);
      return key
        ? (db
            .prepare("SELECT strategy FROM local_policies WHERE key=?")
            .get(key)?.strategy ?? null)
        : null;
    },
    close() {
      db.close();
    },
  };
}
