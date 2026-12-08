import { indexItems } from "../src/ast-context.js";
import { openPolicyStore } from "../src/local-policy-store.js";
import { readFileSync } from "node:fs";
import { adaptiveCycle } from "../src/adaptive.js";
import { repeatedBenchmark } from "../src/repeated-benchmark.js";
import { discoverOllama } from "../src/discovery.js";
const [trainFile, holdoutFile, model] = process.argv.slice(2);
if (!trainFile || !holdoutFile || !model)
  throw Error("Usage: node scripts/evaluate-strategies.js TRAIN HOLDOUT MODEL");
const ast = process.env.NOETIVUS_AST === "1";
const load = (file) =>
  JSON.parse(readFileSync(file, "utf8")).map((t) =>
    ast ? { ...t, context: indexItems(t.context) } : t,
  );
const training = load(trainFile),
  holdout = load(holdoutFile);
const baseUrl = process.env.OLLAMA_URL;
const before = await discoverOllama({ baseUrl });
const identity = before.find((m) => m.model === model);
if (!identity || identity.version === "unknown")
  throw Error("Model digest unavailable");
const result = await adaptiveCycle({
  training,
  holdout,
  strategies: [
    { id: "file", chunking: false },
    { id: "chunk", chunking: true },
  ],
  evaluate: async (tasks, s) => {
    const r = await repeatedBenchmark(tasks, {
      model,
      baseUrl,
      chunking: s.chunking,
      repeats: 2,
    });
    return {
      ...r,
      qualityGate:
        r.qualityGate &&
        r.candidatePassed === tasks.length * 2 &&
        r.baselinePassed === tasks.length * 2,
    };
  },
});
const models = await discoverOllama({ baseUrl });
if (models.find((m) => m.model === model)?.version !== identity.version)
  throw Error("Model changed during evaluation");
if (process.env.NOETIVUS_POLICY_DB && result.selected) {
  const store = openPolicyStore(process.env.NOETIVUS_POLICY_DB);
  try {
    store.save(
      { ...identity, agent: "noetivus-local", agent_version: ast ? "2" : "1" },
      result,
    );
  } finally {
    store.close();
  }
}
console.log(JSON.stringify({ model, identity, models, ...result }, null, 2));
