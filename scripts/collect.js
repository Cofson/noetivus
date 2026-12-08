import { createInterface } from "node:readline";
import { collectLines } from "../src/collector.js";
const meta = JSON.parse(process.env.NOETIVUS_META || "{}");
const key = process.env.NOETIVUS_KEY;
if (
  !key ||
  !meta.id ||
  !meta.project ||
  !meta.task_type ||
  typeof meta.success !== "boolean"
)
  throw Error(
    "Set NOETIVUS_KEY and NOETIVUS_META with id, project, task_type and success",
  );
const url = process.env.NOETIVUS_URL || "http://127.0.0.1:3000";
const u = new URL(url);
if (
  u.protocol !== "https:" &&
  !(
    u.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)
  )
)
  throw Error("HTTPS required for remote collection");
console.log(
  JSON.stringify({
    sent: await collectLines(
      createInterface({ input: process.stdin, crlfDelay: Infinity }),
      { url, key, meta },
    ),
  }),
);
