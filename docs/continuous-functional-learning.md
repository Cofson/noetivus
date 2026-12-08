# Continuous functional learning
Set NOETIVUS_FUNCTIONAL_DB and NOETIVUS_ALLOW_DOCKER=1, then run
node scripts/functional-cycle.js TRAIN HOLDOUT. The foreground loop is
node scripts/functional-learning-loop.js TRAIN HOLDOUT. Default interval is
24 hours, one installed model per cycle, two repeats and four attempts.
The cycle tests chunk against baseline with exact model identity, records
training and holdout assessments and never automatically activates a policy.
A completed reevaluation replaces active state with eligible or blocked;
execution errors leave prior state unchanged. History is transactional with
registry writes; the latest 1000 events are exposed. Older events remain stored.
Dataset changes and new digests trigger evaluation; failed runs are retried
on later cycles. No distributed locking or guaranteed descendant cleanup.
The existing pilot is too small; no new independent tasks are supplied here.
