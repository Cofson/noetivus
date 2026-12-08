import { readFileSync } from "node:fs";
import { assessFunctionalPolicy } from "../src/functional-policy.js";
const [file, model, strategy = "chunk"] = process.argv.slice(2);
if (!file || !model)
  throw Error(
    "Usage: node scripts/assess-functional-policy.js REPORT MODEL [STRATEGY]",
  );
const report = JSON.parse(readFileSync(file, "utf8"));
const version = report.pairs?.[0]?.baseline?.modelVersion;
console.log(
  JSON.stringify(
    assessFunctionalPolicy(
      {
        provider: "ollama",
        model,
        version,
        agent: "noetivus-local",
        agent_version: process.env.NOETIVUS_AST === "1" ? "2" : "1",
      },
      strategy,
      report,
    ),
    null,
    2,
  ),
);
