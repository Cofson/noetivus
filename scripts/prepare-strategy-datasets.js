import { readFileSync, writeFileSync } from "node:fs";
import { validationManifest } from "../src/validation-manifest.js";
const [
  symbols = "benchmark-symbols-evidence.json",
  chunks = "benchmark-chunks.json",
  trainOutput = "benchmark-training.json",
  holdoutOutput = "benchmark-holdout.json",
] = process.argv.slice(2);
const a = JSON.parse(readFileSync(symbols, "utf8")),
  b = JSON.parse(readFileSync(chunks, "utf8"));
if (a.length < 4 || b.length < 4) throw Error("Insufficient tasks");
const training = [
    ...a.filter((_, i) => i % 2 === 0),
    ...b.filter((_, i) => i % 2 === 0),
  ],
  holdout = [
    ...a.filter((_, i) => i % 2 === 1),
    ...b.filter((_, i) => i % 2 === 1),
  ];
validationManifest(training, holdout);
writeFileSync(trainOutput, JSON.stringify(training, null, 2));
writeFileSync(holdoutOutput, JSON.stringify(holdout, null, 2));
