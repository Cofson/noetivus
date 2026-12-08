# Contract-sensitive recovery experiment

The original discount task does not specify argument order in its public question.
The candidate failed initial and repair verification, then succeeded using full
context. This does not prove the cause of failure. Preserve the original dataset.

The new variant adds an explicit public interface equally to both arms, without
passing test inputs or expected outputs to the model. Separately, an opt-in
NOETIVUS_MISMATCH_RECOVERY=full skips reduced-context repair after a verified
output mismatch. This is an experimental heuristic, not a default policy.

Run the original dataset with default and full recovery, then the contract
variant with default recovery. Compare all tokens, successes, regressions and
retry stages. Do not compare changed prompts as if they were identical tasks.
The single-task variant is diagnostic, not independent holdout evidence.
