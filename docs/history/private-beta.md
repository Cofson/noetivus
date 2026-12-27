# Noetivus Private Beta
Experimental local-first AI coding efficiency tooling. Not production-ready.

Requires Git, Node.js 22.13+ (24 recommended), Docker and Ollama for local benchmarks. Obtain repository access from the maintainer.

```sh
git clone https://github.com/Cofson/noetivus.git
cd noetivus
npm install --ignore-scripts
npm test
ollama list
docker pull node:24-bookworm-slim
node scripts/verify-code.js examples/verification-job.json
```
Use only non-sensitive sample tasks. Agent wrappers may incur provider costs and transmit context; do not use confidential code or production credentials. Optimization defaults off. Do not enable unrestricted agent permissions. Report OS, Node version, model/digest, command, expected/actual behavior, token counts and sanitized errors. Never send secrets or raw prompts. No automatic telemetry upload required. Pilot: three training and two holdout repositories, same maintainer; no generalization or autonomous learning proof. No independent security audit.

## Optional local policy onboarding
Run `node scripts/beta-onboarding.js qwen2.5-coder:7b` after installing the model. This generates a fresh repository snapshot and synthetic datasets in a unique local directory and evaluates a policy. No policy is saved unless quality gates pass. This is a calibration pilot, not independent evidence. Existing benchmark files are not overwritten. Compare results only within the same dataset and answer-validation version.
