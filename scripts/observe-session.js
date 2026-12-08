import { createReadStream, readFileSync } from "node:fs";
import { boundedJsonl } from "../src/bounded-jsonl.js";
import { observeSession } from "../src/session-observability.js";

const [agent, file, rates] = process.argv.slice(2);
if (!agent || !file || !rates)
  throw Error(
    "Usage: node scripts/observe-session.js claude-code|claude-transcript|codex JSONL RATES_JSON",
  );
const events = [];
for await (const event of boundedJsonl(createReadStream(file)))
  events.push(event);
console.log(
  JSON.stringify(
    observeSession(events, agent, JSON.parse(readFileSync(rates, "utf8"))),
    null,
    2,
  ),
);
