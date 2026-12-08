import { readFileSync } from "node:fs";
import { verifyCode } from "../src/verify-code.js";
const [file] = process.argv.slice(2);
if (!file) throw Error("Usage: node scripts/verify-code.js JOB.json");
const result = await verifyCode(JSON.parse(readFileSync(file, "utf8")));
console.log(JSON.stringify(result, null, 2));
if (!result.verified) process.exitCode = 1;
