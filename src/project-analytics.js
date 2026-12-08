import { summarize } from "./analytics.js";
export function projectAnalytics(rows) {
  const groups = new Map();
  for (const r of rows) {
    if (typeof r.project !== "string") throw Error("Invalid project");
    if (!groups.has(r.project)) groups.set(r.project, []);
    groups.get(r.project).push(r);
  }
  return [...groups].map(([project, items]) => ({
    project,
    ...summarize(items),
  }));
}
