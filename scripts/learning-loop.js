import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
const [training, holdout] = process.argv.slice(2);
const interval = Number(process.env.NOETIVUS_LEARNING_INTERVAL_MS || 3600000);
if (
  !training ||
  !holdout ||
  !process.env.NOETIVUS_POLICY_DB ||
  !Number.isSafeInteger(interval) ||
  interval < 60000 ||
  interval > 86400000
)
  throw Error("Invalid learning configuration");
const controller = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => controller.abort());
while (!controller.signal.aborted) {
  await new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [
        fileURLToPath(new URL("./recheck-models.js", import.meta.url)),
        training,
        holdout,
      ],
      { stdio: "inherit" },
    );
    const stop = () => child.kill("SIGTERM");
    controller.signal.addEventListener("abort", stop, { once: true });
    child.once("error", (e) => {
      console.error(e.message);
    });
    child.once("close", (code) => {
      controller.signal.removeEventListener("abort", stop);
      if (code !== 0 && !controller.signal.aborted)
        console.error("Re-evaluation failed; existing policies unchanged");
      resolve();
    });
  });
  try {
    await delay(interval, undefined, { signal: controller.signal });
  } catch (e) {
    if (e.name !== "AbortError") throw e;
  }
}
