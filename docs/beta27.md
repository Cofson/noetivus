# Validation checklist
1. Install dependencies and run npm test on Node 22 and 24.
2. Generate and commit package-lock.json with npm install --package-lock-only --ignore-scripts; switch CI and Docker to npm ci only after the lockfile exists.
3. On a dedicated development machine with Docker, preload node:24-bookworm-slim and run node scripts/verify-code.js examples/verification-job.json. This is a smoke test, not isolation certification.
4. Evaluate strategies with NOETIVUS_POLICY_DB=policy.sqlite and the existing diagnostic training/holdout files. Keep AST mode consistent between evaluation and execution.
5. Run the verified benchmark with NOETIVUS_ALLOW_DOCKER=1 and the same policy database. The supplied example has no context and cannot establish optimization gains.
6. Use scripts/validation-report.js to recompute metrics from pairs. An optimization gate requires actual policy application, full verification and fewer tokens.
7. Obtain unseen repository tasks, native agent integration and independent security review before claiming enterprise readiness.

Review findings (limited source review, not independent audit): API verified flag is caller-attested; Docker VM is not a hardened boundary; model policies are local trusted-operator data; AST handles a narrow subset; no native live agent interception; no independent dataset. Dependency lock generation was blocked by registry connectivity in the development environment.
