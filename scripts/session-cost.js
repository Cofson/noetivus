import { readFileSync } from "node:fs";
import { sessionCost, terminalUsage } from "../src/session-cost.js";
const [file, pricing] = process.argv.slice(2);
if (!file || !pricing)
  throw new Error(
    "Usage: node scripts/session-cost.js TERMINAL_EVENT_JSON RATES_JSON",
  );
console.log(
  JSON.stringify(
    sessionCost(
      terminalUsage(JSON.parse(readFileSync(file, "utf8"))),
      JSON.parse(readFileSync(pricing, "utf8")),
    ),
    null,
    2,
  ),
);
