import test from "node:test";
import assert from "node:assert/strict";
import { releaseEvidence } from "../src/release-evidence.js";
import { prepareAgentPrompt } from "../src/agent-prompt.js";
test("missing evidence blocks release", () =>
  assert.equal(
    releaseEvidence({ commit: "a".repeat(40), artifacts: [] }).ready,
    false,
  ));
test("wrong commit is rejected", () =>
  assert.equal(
    releaseEvidence({
      commit: "a".repeat(40),
      artifacts: [
        {
          kind: "ci",
          commit: "b".repeat(40),
          content: "ok",
          reviewed: true,
          passed: true,
        },
      ],
    }).evidence[0].accepted,
    false,
  ));
test("agent optimization defaults off", () => {
  const x = prepareAgentPrompt({
    question: "q",
    budget: 0,
    context: [{ id: "a", path: "a.js", text: "hello", tokens: 2 }],
  });
  assert.deepEqual(x.retainedIds, ["a"]);
  assert.equal(x.fallback, true);
});
