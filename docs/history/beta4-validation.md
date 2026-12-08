# Beta 4 validation
Run node scripts/generate-repository-benchmark.js from the repository root, then node scripts/benchmark-repository.js benchmark-repository.json MODEL.
Four read-only questions use actual Noetivus source files. Static relative ESM import extraction is heuristic, not a full parser; dynamic imports, CommonJS and aliases are unsupported. Token budgets are estimates. This is a smoke test, not patch generation or a representative real-world benchmark. No generated code is executed.
