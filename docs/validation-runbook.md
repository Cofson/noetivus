# Consolidated validation runbook

From the repository root:

```sh
npm ci --ignore-scripts
npm test
node scripts/audit-dependencies.js
node scripts/review-reachability.js > reachability.json
node scripts/check-sandbox.js
```

The reachability report is advisory; inspect external consumers, subprocesses,
and dynamic paths before removing modules. Keep historical entrypoints until
compatibility is established.

For a frozen real-task dataset (20–30 distinct tasks with pinned provenance):

```sh
NOETIVUS_ALLOW_DOCKER=1 NOETIVUS_REPEATS=2 node scripts/experiment.js DATASET.json MODEL file > experiment.json
```

Do not substitute synthetic examples for representative evidence. Keep raw
results private until reviewed for sensitive content. Record commit, model
digest, dataset hash, all retry tokens and verified success counts.

For actual agent sessions, export one supported CLI JSONL session per file and
run scripts/observe-session.js with operator-supplied rates. Do not publish raw
transcripts. Compare aggregate output against provider usage.

Security checklist: inspect Docker image digest, local daemon privileges,
network isolation, cleanup and resource limits; inspect dependencies and
credential handling. Docker is not a hardened multi-tenant boundary.
The legacy isolated verifier is not equivalent to the canonical functional
verifier; do not use it for new evidence. No independent audit is claimed.
