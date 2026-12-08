# Functional intelligence registry

Use a separate NOETIVUS_FUNCTIONAL_DB SQLite file. Existing comprehension policies
and experimental benchmark execution are unchanged. Evaluate with:

    node scripts/functional-registry.js evaluate MODEL DIGEST chunk TRAIN HOLDOUT TRAIN_REPORT HOLDOUT_REPORT

Both datasets must have one matching task_type, disjoint declared repositories,
pinned commits, distinct content, complete paired coverage, at least 20 distinct
tasks per split, strict quality and positive token savings. Reports are trusted
operator inputs; provenance and execution are not independently authenticated.
Evaluate replaces the previous record, including active records, with eligible
or blocked. Activate explicitly with activate MODEL DIGEST TYPE; revoke with
revoke MODEL DIGEST TYPE; inspect with list. Revocation returns to baseline, not
an older optimized strategy. A new digest requires fresh evaluation.

Run a single verified task using NOETIVUS_ALLOW_DOCKER=1 and
node scripts/run-functional.js TASK MODEL. The runtime uses only the functional
registry and exact model identity and task type. Missing or inactive policies
use baseline. Existing recovery budgets still apply. This is local operator-driven
lifecycle management, not autonomous learning or scheduled reevaluation.
The current upstream pilot is too small to activate any policy.
