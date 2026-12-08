import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
// Experimental local runner. Docker is not a hardened multi-tenant security boundary.
export async function verifyCode({
  source,
  cases,
  image = process.env.NOETIVUS_SANDBOX_IMAGE || "node:24-bookworm-slim",
}) {
  if (
    typeof source !== "string" ||
    Buffer.byteLength(source) > 65536 ||
    !Array.isArray(cases) ||
    !cases.length ||
    cases.length > 100 ||
    cases.some(
      (c) => !Array.isArray(c.args) || !Object.hasOwn(c, "expected"),
    ) ||
    Buffer.byteLength(JSON.stringify(cases)) > 65536
  )
    throw Error("Invalid verification job");
  if (!/^node:24-bookworm-slim(?:@sha256:[a-f0-9]{64})?$/.test(image))
    throw Error("Unsupported image");
  if (
    process.env.NOETIVUS_REQUIRE_PINNED_IMAGE === "1" &&
    !image.includes("@sha256:")
  )
    throw Error("Pinned sandbox image required");
  const name = "noetivus-verify-" + randomUUID();
  // Each invocation receives one input only; expected results are compared on the host.
  const harness = String.raw`const fs=require("node:fs");const vm=require("node:vm");const job=JSON.parse(fs.readFileSync(0,"utf8"));const ctx=vm.createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false}});try{const args=JSON.stringify(job.args);const invoke=vm.runInContext("(function(){const stringify=JSON.stringify;const args=JSON.parse("+JSON.stringify(args)+");return function(fn){return stringify(fn(...args));};})()",ctx,{timeout:1000});vm.runInContext(job.source,ctx,{timeout:1000});const fn=vm.runInContext("solution",ctx,{timeout:1000});if(typeof fn!=="function")throw Error("Missing solution");ctx.invoke=invoke;ctx.fn=fn;const result=vm.runInContext("invoke(fn)",ctx,{timeout:1000});process.stdout.write(JSON.stringify({kind:"result",value:result}));}catch{process.stdout.write(JSON.stringify({kind:"runtime-error"}));}`;
  const run = (args, input, timeout) =>
    new Promise((resolve) => {
      const p = spawn("docker", args, { stdio: ["pipe", "pipe", "ignore"] });
      const chunks = [];
      let bytes = 0,
        timedOut = false,
        overflow = false;
      const timer = setTimeout(() => {
        timedOut = true;
        p.kill("SIGKILL");
      }, timeout);
      p.stdout.on("data", (b) => {
        if (overflow || bytes + b.length > 65536) {
          overflow = true;
          p.kill("SIGKILL");
        } else {
          chunks.push(b);
          bytes += b.length;
        }
      });
      p.stdin.on("error", () => {});
      p.stdin.end(input);
      p.once("error", () => {
        clearTimeout(timer);
        resolve({
          exitCode: null,
          timedOut,
          overflow,
          output: Buffer.concat(chunks).toString("utf8"),
        });
      });
      p.once("close", (exitCode) => {
        clearTimeout(timer);
        resolve({
          exitCode,
          timedOut,
          overflow,
          output: Buffer.concat(chunks).toString("utf8"),
        });
      });
    });
  const results = [];
  for (const [i, c] of cases.entries()) {
    const container = name + "-" + i;
    const result = await run(
      [
        "run",
        "-i",
        "--pull=never",
        "--name",
        container,
        "--network=none",
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--user=65534:65534",
        "--memory=256m",
        "--cpus=1",
        "--pids-limit=64",
        "--ulimit",
        "nofile=128:128",
        "--ulimit",
        "core=0:0",
        "--ipc=none",
        image,
        "node",
        "-e",
        harness,
      ],
      JSON.stringify({ source, args: c.args }),
      10000,
    );
    const cleanup = await run(["rm", "-f", container], "", 10000);
    let matched = false,
      runtimeError = false;
    try {
      const envelope = JSON.parse(result.output);
      runtimeError = envelope.kind === "runtime-error";
      matched =
        envelope.kind === "result" &&
        JSON.stringify(JSON.parse(envelope.value)) ===
          JSON.stringify(c.expected);
    } catch {}
    const passed =
      result.exitCode === 0 &&
      !result.timedOut &&
      !result.overflow &&
      cleanup.exitCode === 0 &&
      matched;
    results.push({
      index: i,
      passed,
      timedOut: result.timedOut,
      cleanup: cleanup.exitCode === 0,
      exitCode: result.exitCode,
      reason: passed
        ? null
        : result.timedOut
          ? "timeout"
          : result.overflow
            ? "output-limit"
            : cleanup.exitCode !== 0
              ? "cleanup-failed"
              : result.exitCode !== 0
                ? "execution-error"
                : runtimeError
                  ? "runtime-error"
                  : "output-mismatch",
    });
    if (!passed) break;
  }
  return {
    verified: results.length === cases.length && results.every((r) => r.passed),
    results,
  };
}
