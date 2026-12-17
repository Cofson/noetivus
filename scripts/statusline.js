// Claude Code statusLine command. In ~/.claude/settings.json:
//   "statusLine": { "type": "command", "command": "node /path/to/noetivus/scripts/statusline.js" }
// Reads Claude Code's status JSON on stdin and prints one line. Never fails
// loudly: on bad input it prints nothing, so the status bar stays usable.
import { statusLine } from "../src/claude-statusline.js";

let text = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => (text += c));
process.stdin.on("end", () => {
  let line = "";
  try {
    line = statusLine(JSON.parse(text), { color: !process.env.NO_COLOR });
  } catch {
    // keep the status bar empty rather than showing an error
  }
  process.stdout.write(line + "\n");
});
