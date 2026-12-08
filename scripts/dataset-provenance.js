import { readFileSync } from "node:fs";
import { datasetProvenance } from "../src/dataset-provenance.js";
const [a, b] = process.argv.slice(2);
if (!a || !b) throw Error("Supply training and holdout datasets");
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
console.log(JSON.stringify(datasetProvenance(read(a), read(b)), null, 2));
