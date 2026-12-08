# Strategy evaluation correction
An exact training tie now abstains rather than consuming holdout on an arbitrary candidate. The dataset preparation CLI mixes both existing task families in both splits. This is a diagnostic split of previously seen synthetic tasks, not independent validation. Model digest is checked before and after evaluation. OLLAMA_TIMEOUT_MS defaults to 120000 and accepts 1000–900000.
Remaining: actual parser integration, persistent adaptive learning, live agent hooks, generated-code sandbox verification and independent security review. No production readiness claim.
