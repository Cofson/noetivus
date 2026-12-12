import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createServer } from "node:net";
test("authenticated adapter ingestion and tenant analytics", async () => {
  const dir = mkdtempSync(join(tmpdir(), "noetivus-"));
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise((r) => socket.close(r));
  const env = {
    ...process.env,
    DB_PATH: join(dir, "test.sqlite"),
    PORT: String(port),
    HOST: "127.0.0.1",
    AUTH_FAILURE_LIMIT: "5",
  };
  let child;
  try {
    const provision = (id) =>
      execFileSync(process.execPath, ["src/server.js", "provision", id], {
        env,
        encoding: "utf8",
      }).trim();
    const a = provision("a"),
      b = provision("b");
    child = spawn(process.execPath, ["src/server.js"], {
      env,
      stdio: "ignore",
    });
    const url = "http://127.0.0.1:" + port;
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try {
        ready = (await fetch(url + "/health")).ok;
        if (ready) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(ready);
    assert.equal((await fetch(url + "/ready")).status, 200);
    const headers = (key) => ({
      authorization: "Bearer " + key,
      "content-type": "application/json",
    });
    assert.equal((await fetch(url + "/v1/models")).status, 401);
    assert.deepEqual(
      await (await fetch(url + "/v1/models", { headers: headers(a) })).json(),
      [],
    );
    const body = JSON.stringify({
      event: {
        done: true,
        model: "local",
        prompt_eval_count: 10,
        eval_count: 5,
        total_duration: 1000000,
      },
      meta: {
        id: "r",
        project: "demo",
        task_type: "fix",
        success: true,
        verified: true,
      },
    });
    assert.equal(
      (
        await fetch(url + "/v1/events", {
          method: "POST",
          headers: headers(a),
          body,
        })
      ).status,
      201,
    );
    assert.equal(
      (
        await fetch(url + "/v1/events", {
          method: "POST",
          headers: headers(a),
          body,
        })
      ).status,
      200,
    );
    assert.equal((await fetch(url + "/v1/analytics")).status, 401);
    assert.equal(
      (
        await (
          await fetch(url + "/v1/analytics", { headers: headers(a) })
        ).json()
      ).runs,
      1,
    );
    assert.equal(
      (
        await (
          await fetch(url + "/v1/analytics", { headers: headers(b) })
        ).json()
      ).runs,
      0,
    );
    // Two failed attempts above; the limit is 5 per minute. The sixth failure
    // starts a lockout for this address, which then refuses every request,
    // a valid key included, without checking the key.
    const bad = { authorization: "Bearer wrong" };
    for (let i = 0; i < 4; i++)
      assert.equal(
        (await fetch(url + "/v1/models", { headers: bad })).status,
        401,
      );
    assert.equal(
      (await fetch(url + "/v1/models", { headers: bad })).status,
      429,
    );
    assert.equal(
      (await fetch(url + "/v1/models", { headers: headers(a) })).status,
      429,
    );
    assert.equal((await fetch(url + "/health")).status, 200);
  } finally {
    if (child && child.exitCode === null) {
      const done = once(child, "exit");
      child.kill();
      await done;
    }
    rmSync(dir, { recursive: true, force: true });
  }
});
