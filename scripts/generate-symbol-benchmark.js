import { readFileSync, writeFileSync } from "node:fs";
const [input = "benchmark-repository.json", output = "benchmark-symbols.json"] =
  process.argv.slice(2);
const original = JSON.parse(readFileSync(input, "utf8"));
const context = original[0].context,
  budget = original[0].budget;
const questions = [
  [
    "hash",
    "What algorithm does hash use? Reply only with the lowercase algorithm name.",
    "sha256",
  ],
  [
    "select",
    "What property of selectContext contains omitted item IDs? Reply only with the property name.",
    "dropped",
  ],
  [
    "generate",
    "What HTTP method does ollamaGenerate use? Reply only with the uppercase method.",
    "POST",
  ],
  [
    "strategy",
    "What does chooseValidatedStrategy return if no eligible training strategy exists? Reply only with the JavaScript literal.",
    "null",
  ],
  [
    "multi",
    "Which HTTP method does ollamaGenerate use, and which algorithm does hash use? Reply only as METHOD,algorithm.",
    "POST,sha256",
  ],
  [
    "closure",
    "Which property of dependencyContext lists omitted IDs? Reply only with the property name.",
    "dropped",
  ],
  [
    "implicit",
    "Which hashing algorithm is used for organization API keys? Reply only with the lowercase algorithm name.",
    "sha256",
  ],
  [
    "unknown",
    "Is there an exported function named nonexistentWidget in the supplied source? Reply only yes or no.",
    "no",
  ],
];
writeFileSync(
  output,
  JSON.stringify(
    questions.map(([id, question, expected]) => ({
      id,
      question,
      expected,
      context,
      budget,
    })),
    null,
    2,
  ),
);
