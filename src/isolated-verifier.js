import { spawn } from "node:child_process";
export async function verifyCode(
  task,
  response,
  { image = "node:24-bookworm-slim" } = {},
) {
  if (typeof response !== "string" || response.length > 16000) return false;
  const code = response
    .trim()
    .replace(/^\x60\x60\x60(?:javascript|js)?\s*\n/i, "")
    .replace(/\n\x60\x60\x60$/, "");
  const payload = JSON.stringify({ code, checks: task.checks });
  return new Promise((resolve, reject) => {
    const name = "noetivus-check-" + crypto.randomUUID();
    const child = spawn(
      "docker",
      [
        "run",
        "--rm",
        "--name",
        name,
        "--pull=never",
        "--network=none",
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--memory=128m",
        "--cpus=0.5",
        "--pids-limit=32",
        "--user=65534:65534",
        "-i",
        image,
        "node",
        "--input-type=module",
        "-e",
        `import vm from 'node:vm';import {isDeepStrictEqual} from 'node:util';let raw='';for await(const c of process.stdin)raw+=c;const {code,checks}=JSON.parse(raw);const ctx=vm.createContext({}, {codeGeneration:{strings:false,wasm:false}});try{vm.runInContext(code,ctx,{timeout:500});for(const c of checks){const actual=vm.runInContext('JSON.stringify(solve(...'+JSON.stringify(c.args)+'))',ctx,{timeout:500});if(!isDeepStrictEqual(JSON.parse(actual),c.expected))process.exit(1);}process.exit(0);}catch{process.exit(1);}`,
      ],
      { stdio: ["pipe", "ignore", "ignore"] },
    );
    const timer = setTimeout(() => {
      child.kill();
      const cleanup = spawn("docker", ["rm", "-f", name], { stdio: "ignore" });
      cleanup.on("error", () => {});
      resolve(false);
    }, 20000);
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 125 || code === 126 || code === 127)
        reject(Error("Docker verifier unavailable"));
      else resolve(code === 0);
    });
    child.stdin.on("error", () => {});
    child.stdin.end(payload);
  });
}
