# Release candidate validation

This branch is preparation, not an RC release. Do not mark evidence passed without reviewing actual artifacts.

## Local model validation
Run beta-onboarding for each model, then final-validation with the generated training and holdout files. Retain complete reports, not only summaries. The upstream pilot has additional edge cases, but still only five repositories from one maintainer; it is not a representative independent issue-fix benchmark.

## Live agents
Use a disposable directory with no sensitive files or credentials in prompts. Install and authenticate each CLI separately. Review Claude permissions; Codex requests read-only sandboxing. Both may transmit prompts to providers and incur costs. Set NOETIVUS_ALLOW_AGENT=1 and NOETIVUS_META with id, project, task_type, success, model and agent_version. Run scripts/run-agent-task.js with claude or codex and a small non-sensitive task JSON. Record terminal summary and CLI version. Summaries remain unverified; inspect the result independently. The wrapper is not native agent interception.

## Security review
Run npm test, scripts/audit-dependencies.js and Docker verification. Review tenant isolation, authentication, secret handling, subprocess lifecycle, prompt exposure in argv, provider data handling and Docker limitations. Use a pinned sandbox image for release evidence. Dependency audit is not a security audit. Do not use untrusted multi-tenant workloads.

## Release gate
Use scripts/release-evidence.js with commit-bound reviewed artifacts for CI, live benchmark, independent holdout, agent integration, sandbox isolation and security review. No version bump until all gates are supported. Retry budgets are estimates before generation and observed spend limits after generation, not hard provider caps.
