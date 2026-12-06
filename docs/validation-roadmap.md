# Validation roadmap

1. Basic context optimization
2. Code comprehension
3. Bug fixing
4. Feature implementation
5. Multi-file context
6. Autonomous context selection
7. Cross-model comparison
8. Adaptive learning with held-out validation
9. Benchmark history: persist measured results with model/version, dataset version, strategy, timestamp, token counts, quality outcomes and optimizer overhead. Compare only compatible cohorts; retain raw evidence and distinguish missing metrics from zero.
10. Visual reporting: integrate benchmark results into the existing dashboard. Show baseline and optimized token bars, absolute and percentage savings, input/output breakdown, verified task success, regressions, optimizer overhead, latency and quality gate. Include historical trends and model filters. Label synthetic versus real repository benchmarks. Financial projections must be separate from measured savings. Never claim quality-preserving savings when quality gates fail. Reuse the existing Node/SQLite architecture; no separate frontend service.

Levels 9 and 10 are planned, not implemented by this document. User-reported live results: Level 1 1094 vs 674 tokens, 12/12 each; Level 2 811 vs 259 tokens, 4/4 each. These are controlled synthetic benchmarks, not general production claims.
