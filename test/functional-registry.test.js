import test from "node:test";
import assert from "node:assert/strict";
import { openFunctionalRegistry } from "../src/functional-registry.js";
import { functionalRuntime } from "../src/functional-runtime.js";
const identity = {
  provider: "ollama",
  model: "m",
  version: "v",
  agent: "noetivus-local",
  agent_version: "1",
};
const tasks = (split) =>
  Array.from({ length: 20 }, (_, i) => ({
    id: split + i,
    question: split + i,
    context: [],
    budget: 0,
    cases: [{ args: [], expected: 1 }],
    repository: "https://github.com/example/" + split + i,
    commit: "a".repeat(40),
    sourceIssue: "fixture",
    task_type: "utility",
  }));
const report = (ts) => ({
  repeats: 1,
  pairs: ts.map((t) => ({
    id: t.id,
    repeat: 0,
    baseline: {
      strategy: "baseline",
      tokens: 100,
      verified: true,
      missingEvidence: [],
      modelVersion: "v",
    },
    candidate: {
      strategy: "chunk",
      tokens: 50,
      verified: true,
      missingEvidence: [],
      modelVersion: "v",
      contextReduced: true,
      fallback: false,
    },
  })),
});
test("registry requires explicit activation, isolates type and digest, supports revocation", () => {
  const db = openFunctionalRegistry(":memory:");
  try {
    const a = tasks("a"),
      b = tasks("b");
    assert.equal(
      db.evaluate(identity, "chunk", a, b, report(a), report(b)).state,
      "eligible",
    );
    assert.equal(db.get(identity, "utility"), null);
    db.activate(identity, "utility");
    assert.equal(db.get(identity, "utility"), "chunk");
    assert.equal(db.get(identity, "other"), null);
    assert.equal(db.get({ ...identity, version: "new" }, "utility"), null);
    db.revoke(identity, "utility");
    assert.equal(db.get(identity, "utility"), null);
    assert.throws(() => db.activate(identity, "utility"));
  } finally {
    db.close();
  }
});
test("negative evidence blocks existing active policy", () => {
  const db = openFunctionalRegistry(":memory:");
  try {
    const a = tasks("a"),
      b = tasks("b"),
      r = report(b);
    db.evaluate(identity, "chunk", a, b, report(a), r);
    db.activate(identity, "utility");
    r.pairs[0].candidate.verified = false;
    assert.equal(
      db.evaluate(identity, "chunk", a, b, report(a), r).state,
      "blocked",
    );
    assert.equal(db.get(identity, "utility"), null);
  } finally {
    db.close();
  }
});
test("reject overlapping repositories and incomplete reports", () => {
  const db = openFunctionalRegistry(":memory:");
  try {
    const a = tasks("a"),
      b = tasks("b");
    assert.throws(
      () => db.evaluate(identity, "chunk", a, a, report(a), report(a)),
      /overlap/,
    );
    const r = report(b);
    r.pairs.pop();
    assert.throws(
      () => db.evaluate(identity, "chunk", a, b, report(a), r),
      /coverage/,
    );
  } finally {
    db.close();
  }
});
test("runtime uses task-specific registry only", async () => {
  const r = await functionalRuntime(
    { task_type: "utility" },
    {
      registry: { get: (i, t) => (t === "utility" ? "chunk" : null) },
      execute: async (t, o) => ({ strategy: o.store.get(identity) }),
    },
  );
  assert.equal(r.strategy, "chunk");
});
