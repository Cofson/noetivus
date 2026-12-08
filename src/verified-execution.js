import { parse } from "acorn";
import { localExecution } from "./local-execution.js";
import { verifyCode } from "./verify-code.js";
export function normalizeSource(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const fenced = text.match(
    /^```(?:javascript|js)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i,
  );
  return fenced ? fenced[1] : text;
}
export async function verifiedExecution(
  task,
  { execute = localExecution, verify = verifyCode, ...options } = {},
) {
  if (!Array.isArray(task.cases) || !task.cases.length)
    throw Error("Verification cases required");
  const start = performance.now();
  const run = await execute({
    ...options,
    question:
      task.question +
      (task.contract ? "\nPublic interface: " + task.contract : "") +
      "\nReturn only JavaScript defining a synchronous function named solution. No markdown. Do not include explanations, imports or exports. Match the requested parameter order and return type.",
    items: task.context,
    budget: task.budget,
  });
  if (run.skipped) return run;
  const source = normalizeSource(run.response?.response);
  const input = run.response?.prompt_eval_count,
    output = run.response?.eval_count;
  if (![input, output].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw Error("Invalid token counts");
  let diagnostic = null;
  if (!source || Buffer.byteLength(source) > 65536)
    diagnostic = "invalid-source";
  else
    try {
      parse(source, { ecmaVersion: "latest", sourceType: "script" });
    } catch {
      diagnostic = "syntax-error";
    }
  const verification = diagnostic
    ? { verified: false, reason: diagnostic }
    : await verify({ source, cases: task.cases });
  return {
    promptHash: run.promptHash,
    modelVersion: run.modelVersion,
    contextReduced: run.contextReduced === true,
    missingEvidence: (task.evidenceIds ?? []).filter(
      (id) => !(run.retainedIds ?? []).includes(id),
    ),
    strategy: run.strategy,
    fallback: run.fallback,
    inputTokens: input,
    outputTokens: output,
    tokens: input + output,
    durationMs: performance.now() - start,
    verified: verification.verified === true,
    verification: {
      results: verification.results ?? [],
      reason: verification.reason ?? null,
    },
  };
}
