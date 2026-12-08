import { test } from "node:test";
import assert from "node:assert/strict";
import { metricsView } from "../src/dashboard-metrics.js";
test("unknown cost is not zero", () =>
  assert.equal(metricsView({ runs: 1, verified: 0 })[3].value, "Unavailable"));
