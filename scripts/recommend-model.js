import { readFileSync } from "node:fs";
import { recommendModel } from "../src/model-routing.js";
const [report, config] = process.argv.slice(2);
if (!report || !config)
  throw Error("Supply profiles JSON and routing config JSON");
console.log(
  JSON.stringify(
    recommendModel(
      JSON.parse(readFileSync(report, "utf8")),
      JSON.parse(readFileSync(config, "utf8")),
    ),
    null,
    2,
  ),
);
