import test from "node:test";
import assert from "node:assert/strict";
import { modelKey, modelStrategy } from "../src/model-policy.js";
test("version changes fail closed", () => {
  const m = {
    provider: "p",
    model: "m",
    version: "1",
    agent: "a",
    agent_version: "1",
  };
  const r = [
    { key: modelKey(m), state: "active", qualityGate: true, strategy: "s" },
  ];
  assert.equal(modelStrategy(m, r, "base"), "s");
  assert.equal(modelStrategy({ ...m, version: "2" }, r, "base"), "base");
});
