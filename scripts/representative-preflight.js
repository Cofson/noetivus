import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { validateDataset } from "../src/dataset-validation.js";
const [dataset, manifest] = process.argv.slice(2);
if (!dataset || !manifest)
  throw Error("Usage: representative-preflight DATASET MANIFEST");
const raw = readFileSync(dataset);
const tasks = validateDataset(JSON.parse(raw));
const m = JSON.parse(readFileSync(manifest));
const hash = createHash("sha256").update(raw).digest("hex");
if (
  tasks.length < 20 ||
  tasks.length > 30 ||
  m.datasetSha256 !== hash ||
  !Array.isArray(m.tasks) ||
  m.tasks.length !== tasks.length
)
  throw Error("Expected 20–30 frozen tasks and matching manifest");
const ids = new Set(),
  sources = new Set(),
  contents = new Set();
for (const t of tasks) {
  const entries = m.tasks.filter((x) => x.id === t.id);
  if (entries.length !== 1) throw Error("Missing or duplicate provenance");
  const x = entries[0];
  if (
    !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(x.repository) ||
    !/^[a-f0-9]{40}$/.test(x.commit) ||
    typeof x.sourceIssue !== "string" ||
    !x.sourceIssue.trim() ||
    typeof x.taskType !== "string" ||
    !x.taskType.trim() ||
    x.split !== "holdout" ||
    t.cases.length < 3
  )
    throw Error("Invalid provenance or insufficient cases: " + t.id);
  const source = JSON.stringify([
    x.repository.toLowerCase(),
    x.sourceIssue.trim(),
  ]);
  const content = createHash("sha256")
    .update(JSON.stringify([t.question, t.context.map((c) => c.text), t.cases]))
    .digest("hex");
  if (ids.has(t.id) || sources.has(source) || contents.has(content))
    throw Error("Duplicate task");
  ids.add(t.id);
  sources.add(source);
  contents.add(content);
}
console.log(
  JSON.stringify(
    {
      datasetSha256: hash,
      distinctTasks: tasks.length,
      structuralGate: true,
      limitations:
        "Operator provenance is not independently verified; no execution or security certification.",
    },
    null,
    2,
  ),
);
