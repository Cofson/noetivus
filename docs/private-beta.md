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
