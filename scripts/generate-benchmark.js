import { writeFileSync } from "node:fs";
const tasks = [];
const families = [
  ["invoiceTotal", (n) => `const invoiceTotal = ${n} * 3;`, (n) => n * 3],
  ["remainingStock", (n) => `const remainingStock = ${n} - 2;`, (n) => n - 2],
  [
    "uniqueCount",
    (n) => `const uniqueCount = new Set([${n}, ${n}, 0]).size;`,
    () => 2,
  ],
  [
    "retryLimit",
    (n) => `const retryLimit = Math.min(${n}, 5);`,
    (n) => Math.min(n, 5),
  ],
  [
    "activeCount",
    (n) => `const activeCount = [${n}, 0, 1].filter(Boolean).length;`,
    () => 2,
  ],
  [
    "roundedPrice",
    (n) => `const roundedPrice = Math.round(${n} / 3);`,
    (n) => Math.round(n / 3),
  ],
  [
    "queueLength",
    (n) => `const queueLength = Array.from({length:${n}}).slice(1).length;`,
    (n) => n - 1,
  ],
  ["bitMask", (n) => `const bitMask = ${n} & 7;`, (n) => n & 7],
  ["defaultPort", (n) => `const defaultPort = null ?? ${n};`, (n) => n],
  [
    "maxScore",
    (n) => `const maxScore = Math.max(${n}, 4);`,
    (n) => Math.max(n, 4),
  ],
];
for (const [name, code, answer] of families)
  for (let n = 2; n < 12; n++) {
    const context = [
      { id: "a", text: code(n), tokens: 30 },
      {
        id: "b",
        text: "Deployment documentation: restart the service after updating environment variables.",
        tokens: 30,
      },
      {
        id: "c",
        text: "Team meeting notes: review documentation and schedule next sprint.",
        tokens: 30,
      },
    ];
    if (n % 2 === 0) context.reverse();
    tasks.push({
      id: name + "-" + n,
      question:
        "What is the value of " + name + "? Reply only with the integer.",
      expected: String(answer(n)),
      context,
      budget: 30,
    });
  }
writeFileSync(
  process.argv[2] || "benchmark-expanded.json",
  JSON.stringify(tasks, null, 2),
);
