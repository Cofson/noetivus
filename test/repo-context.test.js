import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadContext } from "../src/repo-context.js";
test("loads static imports and rejects traversal", () => {
  const root = mkdtempSync(join(tmpdir(), "noetivus-"));
  try {
    writeFileSync(join(root, "a.js"), "import {x} from './b.js';");
    writeFileSync(join(root, "b.js"), "export const x=1;");
    assert.deepEqual(loadContext(root, ["a.js", "b.js"])[0].dependencies, [
      "b.js",
    ]);
    assert.throws(() => loadContext(root, ["../outside.js"]), /Invalid path/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
