import { writeFileSync } from "node:fs";
const tasks = Array.from({ length: 12 }, (_, i) => {
  const chunks = [
    {
      id: "helper",
      text: "const base = " + (i + 2) + ";\n",
      symbols: ["base"],
      dependencies: [],
    },
    {
      id: "target",
      text: "export function compute(){ return base * 3; }\n",
      symbols: ["compute"],
      dependencies: ["helper"],
    },
    ...Array.from({ length: 16 }, (_, j) => ({
      id: "noise" + j,
      text:
        "export function unrelated" + j + "(){ return " + (j + 100) + "; }\n",
      symbols: ["unrelated" + j],
      dependencies: [],
    })),
  ];
  const text = chunks.map((c) => c.text).join("");
  return {
    id: "chunk-" + i,
    question: "What integer does compute return? Reply only with the integer.",
    expected: String((i + 2) * 3),
    context: [
      {
        id: "module.js",
        path: "module.js",
        text,
        tokens: Math.ceil(text.length / 3),
        chunks,
      },
    ],
    budget: Math.ceil(text.length / 3),
    evidenceIds: ["module.js"],
    evidenceChunks: [
      { file: "module.js", chunk: "helper" },
      { file: "module.js", chunk: "target" },
    ],
  };
});
writeFileSync(
  process.argv[2] || "benchmark-chunks.json",
  JSON.stringify(tasks, null, 2),
);
