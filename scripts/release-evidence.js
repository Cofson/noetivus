import { readFileSync } from "node:fs";
import { releaseEvidence } from "../src/release-evidence.js";
const [file] = process.argv.slice(2);
if (!file) throw Error("Supply evidence manifest");
const result = releaseEvidence(JSON.parse(readFileSync(file, "utf8")));
console.log(JSON.stringify(result, null, 2));
if (!result.ready) process.exitCode = 1;
