import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
// Fixed local smoke test only. No user code, mounts, credentials or shell.
export async function dockerSmoke({ image = "node:24-bookworm-slim" } = {}) {
  if (!/^node:24-bookworm-slim(?:@sha256:[a-f0-9]{64})?$/.test(image))
    throw Error("Unsupported image");
  const name = "noetivus-check-" + randomUUID();
  const run = (args, timeout) =>
    new Promise((resolve) => {
      const p = spawn("docker", args, { stdio: "ignore" });
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        p.kill("SIGKILL");
      }, timeout);
      p.once("error", () => {
        clearTimeout(timer);
        resolve({ exitCode: null, timedOut });
      });
      p.once("close", (exitCode) => {
        clearTimeout(timer);
        resolve({ exitCode, timedOut });
      });
    });
  const result = await run(
    [
      "run",
      "--pull=never",
      "--name",
      name,
      "--network=none",
      "--read-only",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--user=65534:65534",
      "--memory=256m",
      "--cpus=1",
      "--pids-limit=64",
      image,
      "node",
      "-e",
      "if(process.getuid()!==65534)process.exit(1)",
    ],
    30000,
  );
  const cleanup = await run(["rm", "-f", name], 10000);
  return {
    ...result,
    cleanup: cleanup.exitCode === 0,
    passed: result.exitCode === 0 && !result.timedOut && cleanup.exitCode === 0,
  };
}
