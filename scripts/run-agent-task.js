import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { prepareAgentPrompt } from "../src/agent-prompt.js";
const [agent, file] = process.argv.slice(2);
if (
  !["claude", "codex"].includes(agent) ||
  !file ||
  process.env.NOETIVUS_ALLOW_AGENT !== "1"
)
  throw Error("Explicit agent opt-in required");
const task = JSON.parse(readFileSync(file, "utf8"));
const prepared = prepareAgentPrompt(task, {
  enabled: process.env.NOETIVUS_EXPERIMENTAL_AGENT_OPTIMIZATION === "1",
});
if (Buffer.byteLength(prepared.prompt) > 100000)
  throw Error("Prompt exceeds CLI limit");
const args =
  agent === "claude"
    ? [
        "-p",
        "--output-format",
        "stream-json",
        "--verbose",
        // Task context comes from repositories and may contain instructions.
        // Match Codex's read-only sandbox: read and search only, no shell,
        // no edits, no web access.
        "--allowedTools",
        "Read,Grep,Glob",
        "--disallowedTools",
        "Bash,Edit,MultiEdit,Write,NotebookEdit,WebFetch,WebSearch",
        "--",
        prepared.prompt,
      ]
    : ["exec", "--json", "--sandbox", "read-only", "--", prepared.prompt];
const child = spawn(
  process.execPath,
  [
    fileURLToPath(new URL("./capture-agent.js", import.meta.url)),
    agent,
    ...args,
  ],
  { stdio: "inherit", shell: false },
);
child.once("error", (e) => {
  console.error(e.message);
  process.exitCode = 1;
});
child.once("close", (code) => {
  process.exitCode = code ?? 1;
});
