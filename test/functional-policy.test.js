import test from "node:test";
import assert from "node:assert/strict";
import {
  assessFunctionalPolicy,
  functionalStrategy,
} from "../src/functional-policy.js";
const identity = {
  provider: "ollama",
  model: "m",
  version: "v",
  agent: "noetivus-local",
  agent_version: "1",
};
const run = (strategy, tokens) => ({
  strategy,
  tokens,
  modelVersion: "v",
  verified: true,
  missingEvidence: [],
  contextReduced: strategy === "chunk",
  fallback: strategy === "baseline",
});
const report = () => ({
  pairs: Array.from({ length: 20 }, (_, i) => ({
    id: String(i),
    repeat: 0,
    baseline: run("baseline", 100),
    candidate: run("chunk", 50),
  })),
});
test("eligible only with quality and savings; changed digest falls back", () => {
  const r = assessFunctionalPolicy(identity, "chunk", report());
  assert.equal(functionalStrategy(identity, r), "chunk");
  assert.equal(
    functionalStrategy({ ...identity, version: "new" }, r),
    "baseline",
  );
});
test("regression and cost increase block eligibility", () => {
  const r = report();
  r.pairs[0].candidate.verified = false;
  assert.equal(
    assessFunctionalPolicy(identity, "chunk", r).reason,
    "regression",
  );
  const s = report();
  for (const p of s.pairs) p.candidate.tokens = 110;
  assert.equal(
    assessFunctionalPolicy(identity, "chunk", s).reason,
    "no-savings",
  );
});
test("repeats cannot inflate distinct tasks", () => {
  const r = report();
  r.pairs.forEach((p, i) => {
    p.id = "same";
    p.repeat = i;
  });
  assert.equal(
    assessFunctionalPolicy(identity, "chunk", r).reason,
    "insufficient-evidence",
  );
});
test("duplicate pairs rejected", () => {
  const r = report();
  r.pairs.push(r.pairs[0]);
  assert.throws(
    () => assessFunctionalPolicy(identity, "chunk", r),
    /Duplicate/,
  );
});
