# Final validation gates

## Representative functional evaluation
Freeze 20–30 distinct real tasks with at least three executable cases each.
Use a separate manifest with datasetSha256 and tasks entries containing id,
repository (GitHub HTTPS URL), commit (40 hex), sourceIssue, taskType and
split ("holdout"). Manually verify provenance, licensing, independence from
tuning data, test adequacy and task representativeness. The preflight checks
structure and exact duplicates only.

```sh
node scripts/representative-preflight.js real-tasks.json real-manifest.json
NOETIVUS_ALLOW_DOCKER=1 NOETIVUS_REQUIRE_PINNED_IMAGE=1 NOETIVUS_SANDBOX_IMAGE="$PINNED_IMAGE" node scripts/experiment.js real-tasks.json qwen2.5-coder:32b file > representative-results.json
```

Set PINNED_IMAGE to an already locally installed allowed Node image with its
verified digest. Do not use confidential source without permission.

## Agent validation
Collect consented real Claude Code and Codex JSONL sessions; run observe-session
with operator rates. Compare terminal usage against native reports, check
multiple turns, cache fields and repeated reads. Do not publish transcripts.

## Security
Run npm ci, npm test, npm audit --omit=dev, and check-sandbox. Review container
cleanup, Docker daemon trust, image provenance, tenant isolation, credential
handling and bounded input/output. Obtain independent review before production.
Docker and node:vm are not a hardened multi-tenant boundary.

## Release decision
Record commit, dataset hash, model digest, image digest, raw private evidence,
regressions, total retry tokens and verified success. No release gate is
satisfied merely by this checklist or by CI.
