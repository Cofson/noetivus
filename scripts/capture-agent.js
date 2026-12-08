import { spawn } from "node:child_process";
import { boundedJsonl } from "../src/bounded-jsonl.js";
import { summarizeAgentEvents } from "../src/agent-events.js";
const [agent, ...args] = process.argv.slice(2);
if (
  !["claude", "codex"].includes(agent) ||
  !args.length ||
  process.env.NOETIVUS_ALLOW_AGENT !== "1"
)
  throw Error("Explicit agent opt-in and CLI arguments required");
const meta = JSON.parse(process.env.NOETIVUS_META || "{}");
if (
  !meta.id ||
  !meta.project ||
  !meta.task_type ||
  typeof meta.success !== "boolean"
)
  throw Error("Set NOETIVUS_META");
const started = performance.now();
const p = spawn(agent, args, {
  stdio: ["ignore", "pipe", "inherit"],
  shell: false,
});
const done = new Promise((resolve, reject) => {
  p.once("error", reject);
  p.once("close", resolve);
});
done.catch(() => {});
const timer = setTimeout(() => p.kill("SIGKILL"), 600000);
const events = [];
try {
  for await (const e of boundedJsonl(p.stdout)) {
    if (["result", "turn.completed"].includes(e.type) && e.usage) {
      if (events.length) throw Error("Multiple executions");
      events.push({
        type: e.type,
        usage: e.usage,
        duration_ms: e.duration_ms,
        model: e.model,
        is_error: e.is_error,
        subtype: e.subtype,
      });
    }
  }
  if ((await done) !== 0) throw Error("Agent failed");
  console.log(
    JSON.stringify(
      summarizeAgentEvents(events, {
        ...meta,
        duration_ms:
          meta.duration_ms ?? Math.round(performance.now() - started),
      }),
    ),
  );
} finally {
  clearTimeout(timer);
  if (p.exitCode === null) p.kill("SIGKILL");
}
