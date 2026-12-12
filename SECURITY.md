# Security

## Reporting a vulnerability

Report suspected vulnerabilities privately through GitHub: on the repository
page, open **Security → Report a vulnerability**. Do not open a public issue
for a vulnerability, and do not include secrets, transcripts or customer data.
Include the affected commit, steps to reproduce and the impact.

## What the report tool does

`scripts/claude-report.js` (and the bundled `dist/noetivus-report.mjs`) reads
Claude Code transcripts under `~/.claude/projects` or
`$CLAUDE_CONFIG_DIR/projects`, makes no network requests, does not modify any
file it reads, and writes only the file named after `--share`. The shared file
contains aggregates and hashed identifiers, not prompts, responses, file paths,
file contents, commands or project names. Reports about anything that breaks
these properties are especially welcome.

## Experimental server

The server under `src/server.js` is experimental and not approved for
production or untrusted multi-tenant use. Run it only on loopback or behind
your own TLS and access controls. Failed authentication is limited per client
address; behind a reverse proxy all clients share the proxy's address, so put
your own limits in the proxy. Dependency audits and smoke tests are not an
independent security audit; Docker isolation, subprocess cleanup,
authentication, resource limits and data retention remain review targets.
