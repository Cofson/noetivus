# Historical pilot evidence

Source: 42 JSON artifacts supplied by the operator. Selected aggregate results
were extracted from the original reports; this is not a rerun or independent
replication. Raw transcripts and task context are not published.

## Functional pilot

| Artifact | Baseline tokens | Candidate tokens | Baseline pass | Candidate pass | Regressions |
|---|---:|---:|---:|---:|---:|
| functional-context-qwen7b.json | 36740 | 10556 | 4/12 | 8/12 | 2 |
| functional-context-qwen32b.json | 29510 | 10596 | 8/12 | 10/12 | 0 |
| functional-context-gemma12b.json | 32834 | 12192 | 8/12 | 10/12 | 0 |
| functional-upstream-qwen7b.json | 13478 | 10968 | 2/4 | 2/4 | 0 |
| functional-upstream-qwen32b.json | 7700 | 6268 | 4/4 | 4/4 | 0 |
| functional-upstream-gemma12b.json | 15614 | 12894 | 2/4 | 2/4 | 0 |
| functional-shipping-v2.json | 3594 | 4420 | 2/2 | 2/2 | 0 |

The first six reports total 135876 versus 63474 tokens (53.29% reduction),
28/48 versus 36/48 successful executions, and two regressions. These are
descriptive pooled repeated executions, not 48 independent tasks. Only the
Qwen 32B upstream report passes the strict gate among those six.
The shipping follow-up is separate: both arms pass 2/2, but the candidate
uses 22.98% more tokens. Do not erase the original regressions.

## Comprehension holdout

| Artifact | Baseline tokens | Candidate tokens | Both pass | Median baseline ms | Median candidate ms |
|---|---:|---:|---:|---:|---:|
| onboarding-qwen2.5-coder-7b.json | 26716 | 13472 | 20/20 | 143.11 | 131.99 |
| onboarding-qwen32b.json | 26704 | 13460 | 20/20 | 3679.37 | 930.48 |
| onboarding-gemma12b-v2.json | 31618 | 15838 | 20/20 | 750.93 | 359.27 |

85038 versus 42770 tokens (49.70% reduction); 60/60 executions per arm.
Ten distinct tasks repeated twice per model, not 60 independent tasks.
Gemma v2 uses corrected literal validation. Latency is descriptive and
hardware-dependent. Comprehension is not functional code verification.

## Limitations

Historical reports are not bound to the current commit. The upstream pilot
is small API reconstruction, not representative issue resolution. Synthetic
tasks and repeated model runs are not independent samples. No paid-agent
savings, energy savings or production reliability claim is established.
The original archive remains private; aggregate JSON is in
[evidence/pilot-aggregates.json](evidence/pilot-aggregates.json).
Representative 20–30 task validation and independent security review remain open.

## Latest Qwen 32B rerun (before contract recovery)

| Artifact | Baseline tokens | Candidate tokens | Baseline pass | Candidate pass | Regressions |
|---|---:|---:|---:|---:|---:|
| result-qwen32b.json | 29510 | 10464 | 8/12 | 10/12 | 0 |
| result-upstream-qwen32b.json | 7700 | 6268 | 4/4 | 4/4 | 0 |

Both reports were inspected in full. Discount consumes 2297 versus 1828 tokens per repeat; quota fails both arms. Context strict gate fails, upstream passes. These are reruns of existing tasks, not additional independent evidence. Contract recovery remains unvalidated.
