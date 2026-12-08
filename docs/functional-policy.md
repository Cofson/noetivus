# Functional policy assessment

Functional generation evidence is separate from comprehension calibration. Run
`node scripts/assess-functional-policy.js REPORT MODEL chunk` to assess an existing
verified benchmark. The assessor recomputes quality and token totals from pairs,
requires all runs verified, no missing evidence, actual context reduction,
positive aggregate savings including retries, and at least 20 distinct task IDs.
Repeated runs do not increase the distinct-task count.

This is an advisory eligibility gate, not automatic promotion or runtime routing.
Reports are operator-supplied and task IDs do not prove independent provenance.
The model name and AST setting must match the original benchmark. A changed model
digest invalidates the exact identity match. Independent holdout evidence and
persistent functional registry integration remain required before activation.
Existing benchmark behavior is unchanged.
