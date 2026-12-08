import { spawnSync } from "node:child_process";
import { discoverOllama } from "../src/discovery.js";
import { openPolicyStore } from "../src/local-policy-store.js";
import { fileURLToPath } from "node:url";
const [training, holdout] = process.argv.slice(2);
if (!training || !holdout || !process.env.NOETIVUS_POLICY_DB)
  throw Error("Training, holdout and policy DB required");
const models = await discoverOllama({ baseUrl: process.env.OLLAMA_URL });
const store = openPolicyStore(process.env.NOETIVUS_POLICY_DB);
let pending;
try {
  pending = models.filter(
    (m) =>
      m.version !== "unknown" &&
      !store.get({
        ...m,
        agent: "noetivus-local",
        agent_version: process.env.NOETIVUS_AST === "1" ? "2" : "1",
      }),
  );
} finally {
  store.close();
}
for (const m of pending.slice(0, 1)) {
  const run = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("./evaluate-strategies.js", import.meta.url)),
      training,
      holdout,
      m.model,
    ],
    { stdio: "inherit", timeout: 3600000 },
  );
  if (run.status !== 0) process.exitCode = 1;
}
