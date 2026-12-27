# Testing Noetivus with Claude Code

Thanks for testing. This takes about five minutes and costs nothing: Noetivus
reads the session logs Claude Code already writes on your machine. It does not
call any model and sends nothing anywhere.

## 1. Install

You need Node.js 18 or newer (`node --version`). The report has no npm
dependencies, so there is no install step. Without git, download
the single file `noetivus-report.mjs` from the
[latest release](https://github.com/Cofson/noetivus/releases/latest) and run it
with `node noetivus-report.mjs` and the same options.

```sh
git clone https://github.com/Cofson/noetivus.git
cd noetivus
```

## 2. Run the report

```sh
node scripts/claude-report.js --days 30 --share noetivus-report.json
```

This reads `~/.claude/projects` (and `$CLAUDE_CONFIG_DIR/projects` if set),
prints a summary and writes `noetivus-report.json`. Other options:

- `--days 7`, `--since 2026-11-01` or `--all` to change the period
- a folder or `.jsonl` file as an argument to analyze specific sessions
- `--help` for everything else

The summary includes a "Claude Code" line: which Claude Code versions you ran,
and why your cache was rebuilt (breaks, compaction, model switches, other).
Claude Code 2.1.290 and newer compacts idle sessions on its own; if you are on
an older version, the first recommendation is usually to update.

## 3. Send the file

Send `noetivus-report.json` to the maintainer, plus two lines: roughly what
kind of work these sessions were (feature work, debugging, refactoring, ...)
and whether the numbers look plausible to you.

## 4. Try one change, then compare (optional, most useful)

The summary ends with recommendations, each with a concrete action, an upper
bound on what it could save, and a caveat. Pick one, apply it for about a
week of normal work, then run the report again for that week and compare:

```sh
node scripts/claude-report.js --days 7 --share after.json
node scripts/claude-report.js --compare noetivus-report.json after.json
```

The comparison normalizes per session, message and tool call, shows which
recommendations are no longer flagged, and warns when samples are small.
Send both files and tell us whether the work got done as well as before.
Lower cost only counts if it did.

## Optional: the status line

To see what your cached context would cost to rebuild, add this to
`~/.claude/settings.json` (Claude Code 2.1.251 or newer):

```json
{
  "statusLine": {
    "type": "command",
    "command": "node /path/to/noetivus/scripts/statusline.js"
  }
}
```

It shows the session cost, how long the cache stays warm, a warning shortly
before an expensive cache expires, and what the next message costs once it is
cold. It reads only what Claude Code passes to it and sends nothing.

## What the file contains, and what it does not

Contains: token counts by type, estimated cost at API list prices, models used,
tool names with call counts and output sizes, read and re-read counts,
subagent share, prompt size percentiles, cache rebuild counts and their likely
causes, the range of Claude Code versions you ran, the five most
expensive sessions by date, and the recommendations and signals the report
raises.

Does not contain: prompts, responses, file paths, file contents, commands,
project or folder names, or your session IDs. Sessions appear as 8-character
hashes. MCP tools appear as `mcp:<hash>` so internal server names stay
private. Open the file before sending it; it is plain JSON.

## Reading the summary

- **Cost** is an estimate at Anthropic API list prices (date shown in the
  report). On a Pro, Max, Team or Enterprise seat plan you are not billed
  this amount; read it as API-equivalent usage. When Claude Code recorded its
  own estimate, it is shown next to ours. A large gap is worth reporting.
- **Share of tokens vs share of cost**: cache reads are usually most of the
  tokens but a small part of the cost. Cache writes and output are usually
  what you pay for.
- **Recommendations** name a concrete action. Their savings figures are upper
  bounds: they re-price the usage you already had and assume the change does
  not affect quality or how many tokens the work needs. Only a before/after
  comparison shows what actually happened.

## Known limitations

- The transcript format is not documented by Anthropic and can change between
  Claude Code versions. Tell us your `claude --version` if something looks off.
- Usage on Amazon Bedrock, Google Cloud or with negotiated discounts is priced
  at first-party list prices. Unknown models are listed as unpriced.
- Tool output size is measured in bytes, not tokens.
