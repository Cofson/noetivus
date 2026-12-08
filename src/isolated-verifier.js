import { verifyCode as canonicalVerify } from "./verify-code.js";

// Historical solve() contract, using the canonical per-case Docker verifier.
export async function verifyCode(task, response, options = {}) {
  if (typeof response !== "string" || response.length > 16000) return false;
  const code = response
    .trim()
    .replace(/^\x60\x60\x60(?:javascript|js)?\s*\n/i, "")
    .replace(/\n\x60\x60\x60$/, "");
  const result = await canonicalVerify({
    source: code + "\nfunction solution(...args) { return solve(...args); }",
    cases: task.checks,
    image: options.image,
  });
  return result.verified;
}
