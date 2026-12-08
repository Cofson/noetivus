import { readFileSync } from "node:fs";
import { betaReadiness } from "../src/beta-readiness.js";
const file = process.argv[2];
const evidence = file ? JSON.parse(readFileSync(file, "utf8")) : {};
const result = betaReadiness(evidence);
console.log(JSON.stringify(result, null, 2));
if (!result.ready) process.exitCode = 1;
