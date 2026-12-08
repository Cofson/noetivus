const file = (id, text) => ({
  id,
  text,
  tokens: Math.ceil(text.length / 4),
  priority: 0,
  required: false,
});
const noise = [
  file(
    "deploy.md",
    "Deployment uses staging, release approvals, container images and rollback checklists. ".repeat(
      5,
    ),
  ),
  file(
    "style.md",
    "Design guidelines specify colors, typography, spacing and accessibility labels. ".repeat(
      5,
    ),
  ),
];
const task = (id, level, question, files, checks, expected) => ({
  id,
  level,
  question,
  context: [...files, ...noise],
  checks,
  expected,
});
export const tasks = [
  task(
    "closure",
    2,
    "What integer does closure.js print? Return only the integer.",
    [file("closure.js", "let n=2; const f=()=>++n; f(); console.log(f());")],
    null,
    "4",
  ),
  task(
    "reduce",
    2,
    "What integer does reduce.js print? Return only the integer.",
    [file("reduce.js", "console.log([1,2,3].reduce((a,b)=>a*b,2));")],
    null,
    "12",
  ),
  task(
    "async",
    2,
    "What integer does async.js print? Return only the integer.",
    [
      file(
        "async.js",
        "async function f(){return 3}; console.log((await f())+2);",
      ),
    ],
    null,
    "5",
  ),
  task(
    "alias",
    2,
    "What integer does alias.js print? Return only the integer.",
    [file("alias.js", "const a={n:1};const b=a;b.n=7;console.log(a.n);")],
    null,
    "7",
  ),
  task(
    "clamp",
    3,
    "Fix clamp.js. Return only a JavaScript function named solve(x,lo,hi) that clamps x inclusively.",
    [
      file(
        "clamp.js",
        "function solve(x,lo,hi){return Math.min(lo,Math.max(hi,x))}",
      ),
    ],
    [
      { args: [5, 0, 3], expected: 3 },
      { args: [-1, 0, 3], expected: 0 },
      { args: [2, 0, 3], expected: 2 },
    ],
  ),
  task(
    "sum",
    3,
    "Fix sum.js. Return only a JavaScript function named solve(xs) that sums all numbers, including empty arrays.",
    [file("sum.js", "function solve(xs){return xs.reduce((a,b)=>a+b)}")],
    [
      { args: [[]], expected: 0 },
      { args: [[2, -3, 4]], expected: 3 },
      { args: [[7]], expected: 7 },
    ],
  ),
  task(
    "unique",
    4,
    "Implement unique.js. Return only a JavaScript function named solve(xs) removing duplicates while preserving first occurrence.",
    [
      file(
        "unique.js",
        "// Input is an array of integers. Return a new array.",
      ),
    ],
    [
      { args: [[3, 1, 3, 2, 1]], expected: [3, 1, 2] },
      { args: [[]], expected: [] },
      { args: [[0, 0]], expected: [0] },
    ],
  ),
  task(
    "count",
    4,
    "Implement count.js. Return only a JavaScript function named solve(xs) counting positive integers.",
    [
      file(
        "count.js",
        "// Zero is not positive; input is an array of integers.",
      ),
    ],
    [
      { args: [[0, 1, -2, 3]], expected: 2 },
      { args: [[]], expected: 0 },
      { args: [[-1]], expected: 0 },
    ],
  ),
  task(
    "invoice",
    5,
    "Implement invoice.js using tax.js and rounding.js. Return only a JavaScript function named solve(cents) returning the total in cents.",
    [
      file("invoice.js", "// Add tax then round using the repository rules."),
      file("tax.js", "// Tax is 7.5 percent of subtotal."),
      file(
        "rounding.js",
        "// Round total to nearest integer cent with Math.round.",
      ),
    ],
    [
      { args: [100], expected: 108 },
      { args: [200], expected: 215 },
      { args: [0], expected: 0 },
    ],
  ),
  task(
    "shipping",
    5,
    "Implement shipping.js using tiers.js and units.js. Return only a JavaScript function named solve(grams) returning shipping cents.",
    [
      file("shipping.js", "// Apply the tier rules."),
      file(
        "tiers.js",
        "// Up to and including 1 kg costs 500 cents, otherwise 900 cents.",
      ),
      file("units.js", "// 1 kg equals 1000 grams."),
    ],
    [
      { args: [1000], expected: 500 },
      { args: [1001], expected: 900 },
      { args: [0], expected: 500 },
    ],
  ),
];
