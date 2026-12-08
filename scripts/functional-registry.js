import { readFileSync } from "node:fs";
import { openFunctionalRegistry } from "../src/functional-registry.js";
const [action, model, version, ...args] = process.argv.slice(2);
if (!process.env.NOETIVUS_FUNCTIONAL_DB) throw Error("Functional DB required");
const registry = openFunctionalRegistry(process.env.NOETIVUS_FUNCTIONAL_DB);
const identity = {
  provider: "ollama",
  model,
  version,
  agent: "noetivus-local",
  agent_version: process.env.NOETIVUS_AST === "1" ? "2" : "1",
};
const load = (f) => JSON.parse(readFileSync(f, "utf8"));
try {
  if (action === "list") console.log(JSON.stringify(registry.list(), null, 2));
  else if (action === "evaluate" && args.length === 5)
    console.log(
      JSON.stringify(
        registry.evaluate(identity, args[0], ...args.slice(1).map(load)),
        null,
        2,
      ),
    );
  else if (action === "activate" && args.length === 1)
    registry.activate(identity, args[0]);
  else if (action === "revoke" && args.length === 1)
    registry.revoke(identity, args[0]);
  else
    throw Error(
      "Use list, evaluate MODEL DIGEST STRATEGY TRAIN HOLDOUT TRAIN_REPORT HOLDOUT_REPORT, activate MODEL DIGEST TYPE, or revoke MODEL DIGEST TYPE",
    );
} finally {
  registry.close();
}
