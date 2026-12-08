import { test } from "node:test";
import assert from "node:assert/strict";
import { startScheduler } from "../src/scheduler.js";
test("stop waits for active task", async () => {
  let count = 0;
  const stop = startScheduler(async () => {
    count++;
  });
  await stop();
  assert.equal(count, 1);
  assert.throws(() => startScheduler(() => {}, { intervalMs: 0 }));
});
