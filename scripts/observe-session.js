import { readFileSync, statSync } from "node:fs";
import { observeSession } from "../src/session-observability.js";

const [agent, file, rates] = process.argv.slice(2);
if (!agent || !file || !rates) throw Error("Usage: node scripts/observe-session.js AGENT JSONL RATES_JSON");
if (statSync(file).size > 64 * 1024 * 1024) throw Error("Session too large");
const raw = readFileSync(file, "utf8");
if (Buffer.byteLength(raw) > 64 * 1024 * 1024) throw Error("Session too large");
const events = raw.split(/\r?\n/).filter(line => line.trim()).map(line => {
  if (Buffer.byteLength(line) > 8 * 1024 * 1024) throw Error("Event too large");
  return JSON.parse(line);
});
console.log(JSON.stringify(observeSession(events, agent, JSON.parse(readFileSync(rates, "utf8"))), null, 2));
