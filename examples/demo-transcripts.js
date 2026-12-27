// Writes invented Claude Code transcripts, so the report can be tried without
// real sessions: node examples/demo-transcripts.js demo
// then: node scripts/claude-report.js demo --days 30
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? "demo";
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a, b) => Math.round(a + random() * (b - a));

const tools = [
  ["Read", { file_path: "src/app.js" }, 6000],
  ["Bash", { command: "npm test" }, 14000],
  ["Grep", { pattern: "TODO" }, 3000],
  ["Edit", { file_path: "src/app.js" }, 600],
];
const day = 86400000;
const start = Date.now() - 12 * day;

for (let s = 0; s < 8; s++) {
  const sessionId = `demo-session-${s + 1}`;
  const lines = [];
  let time = start + s * 1.4 * day;
  let context = 28000;
  const add = (type, message, extra = {}) =>
    lines.push({
      type,
      sessionId,
      cwd: "/demo/project",
      version: "2.1.346",
      isSidechain: false,
      timestamp: new Date(time).toISOString(),
      message,
      ...extra,
    });

  for (let turn = 0; turn < 60; turn++) {
    // Two breaks of 90 minutes: the cache expires and is written again.
    const idle = turn === 25 || turn === 45;
    time += idle ? 90 * 60000 : between(20, 90) * 1000;
    const id = `${sessionId}-m${turn}`;
    const [name, input, size] = tools[between(0, tools.length - 1)];
    const fresh = between(1500, 5000);
    const written = turn === 0 || idle ? context : fresh;
    add("assistant", {
      id,
      role: "assistant",
      model: "claude-opus-5-5",
      content: [{ type: "tool_use", id: `${id}-t`, name, input }],
      usage: {
        input_tokens: between(5, 60),
        cache_read_input_tokens: turn === 0 || idle ? 0 : context,
        cache_creation_input_tokens: written,
        cache_creation: { ephemeral_1h_input_tokens: written },
        output_tokens: between(200, 1400),
      },
    });
    time += 2000;
    add("user", {
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: `${id}-t`,
          content: "x".repeat(between(size / 2, size)),
        },
      ],
    });
    context += fresh;

    if (turn % 6 === 5)
      add(
        "assistant",
        {
          id: `${id}-sub`,
          role: "assistant",
          model: "claude-opus-5-5",
          content: [{ type: "text", text: "Searched the code." }],
          usage: {
            input_tokens: between(5000, 20000),
            cache_read_input_tokens: between(20000, 60000),
            output_tokens: between(800, 2500),
          },
        },
        { isSidechain: true },
      );
  }
  const folder = join(dir, "demo-project");
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(folder, `${sessionId}.jsonl`),
    lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
  );
}
console.log(`Wrote 8 invented sessions to ${dir}/`);
