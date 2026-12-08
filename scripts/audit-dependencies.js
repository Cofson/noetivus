import { spawnSync } from "node:child_process";
const result = spawnSync(
  "npm",
  ["audit", "--omit=dev", "--audit-level=moderate", "--json"],
  {
    encoding: "utf8",
    timeout: 120000,
    maxBuffer: 4 * 1024 * 1024,
    shell: false,
  },
);
if (result.error) throw result.error;
let report;
try {
  report = JSON.parse(result.stdout);
} catch {
  throw Error("Audit unavailable");
}
if (report.error || !report.metadata?.vulnerabilities)
  throw Error("Audit unavailable or incomplete");
console.log(JSON.stringify(report, null, 2));
process.exitCode = result.status === 0 ? 0 : 1;
