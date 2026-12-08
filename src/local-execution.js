import { createHash } from "node:crypto";
import { indexItems } from "./ast-context.js";
import { dependencyContext } from "./dependency-context.js";
import { chunkContext } from "./chunks.js";
import { discoverOllama } from "./discovery.js";
import { ollamaGenerate } from "./providers.js";
export async function localExecution({
  question,
  items,
  budget,
  model,
  baseUrl,
  store,
  discover = discoverOllama,
  generate = ollamaGenerate,
  enabled = false,
  ast = false,
  generationOptions,
  expectedVersion,
  recoveryStage = "initial",
  previousPromptHashes = [],
}) {
  const identity = (await discover({ baseUrl })).find((m) => m.model === model);
  if (!identity || !identity.version || identity.version === "unknown")
    throw Error("Model unavailable");
  if (expectedVersion && identity.version !== expectedVersion)
    throw Error("Model changed between attempts");
  const key = {
    ...identity,
    agent: "noetivus-local",
    agent_version: ast ? "2" : "1",
  };
  const stored = enabled ? store.get(key) : null;
  const strategy = ["file", "chunk"].includes(stored) ? stored : null;
  const whole = strategy
    ? dependencyContext(question, ast ? indexItems(items) : items, budget)
    : { items, fallback: true, reason: "baseline" };
  const selected =
    strategy === "chunk" && recoveryStage !== "expand"
      ? chunkContext(question, whole)
      : whole;
  const prompt = [
    question,
    ...selected.items.map((i) => i.path + "\n" + i.text),
  ].join("\n\n");
  const promptHash = createHash("sha256").update(prompt).digest("hex");
  if (recoveryStage === "expand" && previousPromptHashes.includes(promptHash))
    return { skipped: true, promptHash, modelVersion: identity.version };
  const response = await generate({
    model,
    baseUrl,
    options: generationOptions,
    prompt,
  });
  const after = (await discover({ baseUrl })).find((m) => m.model === model);
  if (after?.version !== identity.version)
    throw Error("Model changed during execution");
  return {
    promptHash,
    modelVersion: identity.version,
    strategy: strategy ?? "baseline",
    fallback: selected.fallback,
    reason: selected.reason,
    response,
    retainedIds: selected.items.map((i) => i.id),
    contextReduced:
      JSON.stringify(items.map((i) => [i.id, i.text])) !==
      JSON.stringify(selected.items.map((i) => [i.id, i.text])),
  };
}
