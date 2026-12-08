import test from "node:test";
import assert from "node:assert/strict";
import { openPolicyStore } from "../src/local-policy-store.js";
import { localExecution } from "../src/local-execution.js";
const identity = {
  provider: "ollama",
  model: "m",
  version: "v1",
  agent: "noetivus-local",
  agent_version: "1",
};
const evidence = {
  id: "chunk",
  qualityGate: true,
  regressions: 0,
  missingEvidenceCount: 0,
  tokenReduction: 0.5,
  baselinePassed: 2,
  candidatePassed: 2,
};
test("policy is opt-in and exact-version scoped", async () => {
  const store = openPolicyStore(":memory:");
  try {
    assert.throws(() => store.save(identity, { selected: "chunk" }));
    store.save(identity, {
      selected: "chunk",
      reason: "validated",
      training: [evidence],
      holdout: [evidence],
    });
    assert.equal(store.get(identity), "chunk");
    assert.equal(store.get({ ...identity, version: "v2" }), null);
    const args = {
      question: "x",
      items: [],
      budget: 10,
      model: "m",
      store,
      discover: async () => [{ provider: "ollama", model: "m", version: "v2" }],
      generate: async () => ({ response: "ok" }),
    };
    assert.equal(
      (await localExecution({ ...args, enabled: true })).strategy,
      "baseline",
    );
  } finally {
    store.close();
  }
});
