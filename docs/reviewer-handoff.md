# Independent review handoff

## Scope

Feature freeze at experimental private beta. Review the existing implementation before adding features. The current implementation primarily measures local Ollama context optimization and verified standalone JavaScript tasks. Paid-agent integration is observational/experimental, not validated end-to-end optimization.

## Evidence

Local operator reported 139 passing tests, zero npm audit findings and successful Docker smoke test before the contract-recovery change. Latest Qwen 32B reports: context 29510 -> 10464 tokens, 8/12 -> 10/12 successes, zero regressions; upstream 7700 -> 6268 tokens, 4/4 both. Eight distinct tasks, two repeats each. Context strict gate fails. Discount costs 2297 versus 1828 tokens per repeat; quota fails both arms. Historical Qwen 7B regressions and shipping cost increase remain documented. These reports precede the latest recovery change.

## Reproduce the diagnostic

Run npm ci --ignore-scripts, npm test, npm audit --omit=dev and node scripts/check-sandbox.js.

```sh
NOETIVUS_ALLOW_DOCKER=1 NOETIVUS_MISMATCH_RECOVERY=full node scripts/experiment.js examples/verified-context-benchmark.json qwen2.5-coder:32b file > recovery-full.json
NOETIVUS_ALLOW_DOCKER=1 node scripts/experiment.js examples/verified-contract-benchmark.json qwen2.5-coder:32b file > recovery-contract.json
```

Compare full recovery with the original unchanged dataset; the contract variant changes the prompt equally for both arms and is diagnostic only. Report all attempts and cost increases.

## Open gates / contributor ownership

- Independent 25-task benchmark: not yet assembled or executed. Existing verifier is standalone synchronous JavaScript, not a general repository patch harness.
- Real Claude/Codex sessions: not yet validated.
- Independent security review: not completed.
- Contract recovery live results: pending.
- Public release and licensing: maintainer decision; keep private until resolved.

Reviewers should challenge benchmark representativeness, retry economics, policy promotion, architecture complexity and security. No production readiness, paid-agent savings or energy savings claim. Do not block inviting reviewers on completion of the open gates: these are explicit contribution opportunities.
