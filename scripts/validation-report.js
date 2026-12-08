import { readFileSync } from "node:fs";
const [file] = process.argv.slice(2);
if (!file) throw Error("Usage: node scripts/validation-report.js REPORT");
const r = JSON.parse(readFileSync(file, "utf8"));
const pairs = r.pairs;
if (
  !Array.isArray(pairs) ||
  !pairs.length ||
  pairs.some(
    (p) =>
      !["baseline", "candidate"].every(
        (k) =>
          Number.isSafeInteger(p[k]?.tokens) &&
          p[k].tokens >= 0 &&
          typeof p[k].verified === "boolean",
      ),
  )
)
  throw Error("Invalid report");
const summarize = (k) => {
  const tokens = pairs.reduce((s, p) => s + p[k].tokens, 0),
    passed = pairs.filter((p) => p[k].verified).length;
  return {
    tokens,
    passed,
    tokensPerVerifiedSuccess: passed ? tokens / passed : null,
  };
};
const baseline = summarize("baseline"),
  candidate = summarize("candidate");
const policyApplied = pairs.some(
  (p) =>
    ["file", "chunk"].includes(p.candidate.strategy) &&
    p.candidate.fallback === false &&
    p.candidate.contextReduced === true,
);
const qualityGate =
  baseline.passed === pairs.length &&
  candidate.passed === pairs.length &&
  pairs.every((p) =>
    ["baseline", "candidate"].every(
      (k) =>
        Array.isArray(p[k].missingEvidence) &&
        p[k].missingEvidence.length === 0,
    ),
  );
console.log(
  JSON.stringify(
    {
      baseline,
      candidate,
      policyApplied,
      qualityGate,
      optimizationGate:
        qualityGate && policyApplied && candidate.tokens < baseline.tokens,
    },
    null,
    2,
  ),
);
