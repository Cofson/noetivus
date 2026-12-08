import test from "node:test";
import assert from "node:assert/strict";
import {
  chooseRecovery,
  openRecoveryLearning,
} from "../src/recovery-learning.js";
test("requires distinct evidence and quality", () => {
  assert.equal(
    chooseRecovery([{ stage: "full", tasks: 19, successes: 19, tokens: 100 }]),
    null,
  );
  assert.equal(
    chooseRecovery([
      { stage: "full", tasks: 20, successes: 18, tokens: 1000 },
      { stage: "repair", tasks: 20, successes: 16, tokens: 200 },
    ]),
    "repair",
  );
});
test("duplicate reports cannot inflate confidence", () => {
  const db = openRecoveryLearning(":memory:");
  try {
    const t = { id: "a", question: "q", context: [], task_type: "coding" };
    const report = {
      pairs: [
        {
          id: "a",
          baseline: { attempts: [] },
          candidate: {
            attempts: [
              { failureCategory: "output-mismatch" },
              {
                modelVersion: "v",
                recoveryStage: "full",
                verified: true,
                tokens: 20,
              },
            ],
          },
        },
      ],
    };
    for (let i = 0; i < 30; i++) db.record("m", [t], report);
    assert.equal(
      db.recommend({
        model: "m",
        version: "v",
        mode: "candidate",
        task: { ...t, question: "other" },
        category: "output-mismatch",
      }),
      null,
    );
  } finally {
    db.close();
  }
});
