# Advanced beta validation
Level 1 user-reported live Ollama run: qwen2.5-coder:32b, 1094 baseline tokens, 674 candidate tokens, 12/12 correct in both arms, 0 regressions, 38.39% token reduction. Controlled repetitive fixtures, not representative savings.
Level 2: run node scripts/benchmark-levels.js 2 MODEL. Lexical ranking ignores fixture priority and required flags. Four code comprehension tasks.
Levels 3–5: bug fix, feature and multi-file context fixtures are drafted. They require an isolated execution verifier before live use; never execute untrusted generated JavaScript in the host process.
Level 6: lexical ranking is already used in level 2, but broader autonomous retrieval evaluation remains pending.
Level 7: cross-model runner needs validated executable tasks and at least two models.
Level 8: adaptive selection requires separate training and held-out tasks, persistent evidence and quality gates; not implemented by this branch.
No live results beyond the user-reported level 1. Token budgets use character estimates.