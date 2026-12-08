import { readFileSync } from "node:fs";
import { prepareAgentPrompt } from "../src/agent-prompt.js";
const [file] = process.argv.slice(2);
if (!file) throw Error("Supply task JSON");
const task = JSON.parse(readFileSync(file, "utf8"));
console.log(
  JSON.stringify(
    prepareAgentPrompt(task, {
      enabled: process.env.NOETIVUS_EXPERIMENTAL_AGENT_OPTIMIZATION === "1",
    }),
    null,
    2,
  ),
);
