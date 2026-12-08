# Beta.24
Local import of one completed Claude Code or Codex JSONL execution:
`NOETIVUS_META='{"id":"run1","project":"demo","task_type":"coding","model":"MODEL","success":true,"duration_ms":1000}' node scripts/import-agent.js < agent.jsonl`
Output is a normalized summary, not an automatically submitted run. Model, duration and success metadata must be supplied accurately. No native hook or live prompt interception.
Opt-in foreground learning loop: `NOETIVUS_POLICY_DB=policy.sqlite node scripts/learning-loop.js benchmark-training.json benchmark-holdout.json`. Runs sequentially, default hourly after each completed cycle. Ctrl-C requests shutdown; descendant process termination is not guaranteed. No service installation.
Remaining: native agent optimization, generated-code sandbox, independent benchmark, lockfile and independent security review.
