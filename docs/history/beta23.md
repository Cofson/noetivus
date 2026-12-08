# Beta.23
Opt-in AST indexing uses Acorn for a deliberately narrow subset of JavaScript: named top-level functions only. Unsupported syntax remains whole. Dependencies are conservative identifier matches, not full scope analysis. AST policies use a separate runner version and must be evaluated before use. recheck-models.js evaluates at most one unvalidated model digest per invocation; external scheduling is not installed.
Install dependencies with npm install --ignore-scripts. The dependency is pinned; a generated lockfile is still needed.
Remaining: native Claude Code/Codex hooks, generated-code sandbox verification, independent real-world benchmark and security review. No production readiness claim.
