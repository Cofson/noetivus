import { DatabaseSync } from "node:sqlite";
import { modelKey } from "./model-policy.js";
import { assessFunctionalPolicy } from "./functional-policy.js";
import { datasetProvenance } from "./dataset-provenance.js";
export function assessFunctionalEvidence(
  identity,
  strategy,
  training,
  holdout,
  trainReport,
  holdoutReport,
) {
  const provenance = datasetProvenance(training, holdout);
  const types = new Set([...training, ...holdout].map((t) => t.task_type));
  if (types.size !== 1) throw Error("One task type per policy required");
  const check = (tasks, report) => {
    if (
      !Number.isSafeInteger(report.repeats) ||
      report.repeats < 1 ||
      report.repeats > 5
    )
      throw Error("Invalid repeats");
    const ids = new Set(tasks.map((t) => t.id));
    if (
      report.pairs.length !== ids.size * report.repeats ||
      report.pairs.some((p) => !ids.has(p.id) || p.repeat >= report.repeats)
    )
      throw Error("Incomplete dataset coverage");
    return assessFunctionalPolicy(identity, strategy, report);
  };
  const train = check(training, trainReport),
    test = check(holdout, holdoutReport);
  const distinct = provenance.manifest;
  const unique = (a) => new Set(a).size === a.length;
  if (!unique(distinct.training) || !unique(distinct.holdout))
    throw Error("Duplicate task content");
  return {
    key: modelKey(identity),
    taskType: [...types][0],
    strategy,
    eligible: train.state === "eligible" && test.state === "eligible",
    training: train,
    holdout: test,
    provenance,
  };
}
export function openFunctionalRegistry(path) {
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS functional_registry (key TEXT NOT NULL, task_type TEXT NOT NULL, state TEXT NOT NULL, evidence TEXT NOT NULL, PRIMARY KEY(key,task_type))",
  );
  const put = db.prepare(
    "INSERT INTO functional_registry VALUES (?,?,?,?) ON CONFLICT(key,task_type) DO UPDATE SET state=excluded.state,evidence=excluded.evidence",
  );
  const read = db.prepare(
    "SELECT state,evidence FROM functional_registry WHERE key=? AND task_type=?",
  );
  return {
    evaluate(
      identity,
      strategy,
      training,
      holdout,
      trainReport,
      holdoutReport,
    ) {
      const e = assessFunctionalEvidence(
        identity,
        strategy,
        training,
        holdout,
        trainReport,
        holdoutReport,
      );
      const state = e.eligible ? "eligible" : "blocked";
      put.run(e.key, e.taskType, state, JSON.stringify(e));
      return { ...e, state };
    },
    activate(identity, taskType) {
      const key = modelKey(identity),
        row = key && read.get(key, taskType);
      if (row?.state !== "eligible") throw Error("Policy not eligible");
      put.run(key, taskType, "active", row.evidence);
    },
    revoke(identity, taskType) {
      const key = modelKey(identity),
        row = key && read.get(key, taskType);
      if (row) put.run(key, taskType, "blocked", row.evidence);
    },
    get(identity, taskType) {
      const key = modelKey(identity),
        row = key && read.get(key, taskType);
      if (row?.state !== "active") return null;
      const e = JSON.parse(row.evidence);
      return e.eligible === true &&
        e.key === key &&
        e.taskType === taskType &&
        ["file", "chunk"].includes(e.strategy)
        ? e.strategy
        : null;
    },
    list() {
      return db
        .prepare("SELECT key,task_type,state,evidence FROM functional_registry")
        .all()
        .map((r) => ({ ...r, evidence: JSON.parse(r.evidence) }));
    },
    close() {
      db.close();
    },
  };
}
