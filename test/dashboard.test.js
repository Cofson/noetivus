import { test } from "node:test";
import assert from "node:assert/strict";
import { dashboardHtml } from "../src/dashboard.js";
test("dashboard uses authenticated analytics and safe text output", () => {
  const html = dashboardHtml();
  assert.match(html, /\/v1\/analytics/);
  assert.match(html, /textContent/);
  assert.match(html, /type="password"/);
});
