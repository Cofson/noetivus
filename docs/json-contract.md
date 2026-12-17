# JSON contract (`--json`)

`node scripts/claude-report.js --json` prints the report as JSON. Other tools,
such as spec-council's `actual` command, read it. This page lists the fields
they may rely on. A test (`test/claude-filters.test.js`) fails if a listed
per-session field is renamed or removed.

`schema_version` changes when a listed field is renamed, removed or changes
meaning. Adding fields does not change it.

Current `schema_version`: **1**.

## Top level

| Field             | Type   | Meaning                                                                                                                       |
| ----------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `schema_version`  | number | Version of this contract                                                                                                      |
| `kind`            | string | Always `noetivus-claude-report`                                                                                               |
| `pricing`         | object | `asOf` (date of the built-in list prices) and `source`                                                                        |
| `window`          | object | `since` and `until` as given, or `null`                                                                                       |
| `filters`         | object | Active filters, see below                                                                                                     |
| `totals`          | object | `sessions`, `messages`, `partialSessions`, `toolCalls`, `apiErrors`, `unpricedMessages`, ...                                  |
| `tokens`          | object | `input`, `cacheWrite`, `cachedRead`, `output`                                                                                 |
| `costUsd`         | object | The same four buckets in USD at list price, plus `total`                                                                      |
| `recommendations` | array  | Each has `id`, `title`, `confidence`, `evidence`, `actions`, `estimateNote`, `caveat` and `estimateUsd` (upper-bound savings) |
| `sessions`        | array  | **Only when a filter is active** (`--cwd`, `--branch` or `--until`). See below                                                |

## `analysis` (Claude Code-aware fields)

Added by specs/claude-code-aware-report.md. Causes are inferred from
transcript data; Claude Code's own miss diagnosis is not in transcripts.

| Field                                                                  | Type           | Meaning                                                                                                                                                 |
| ---------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `analysis.claudeCode.minVersion`, `maxVersion`                         | string or null | Range of Claude Code versions (highest version per session)                                                                                             |
| `analysis.claudeCode.sessions`, `unknownVersion`, `withIdleCompaction` | number         | Sessions in total, without a recorded version, and on a version with idle compaction                                                                    |
| `analysis.claudeCode.features`                                         | object         | Feature name to the Claude Code version that added it                                                                                                   |
| `analysis.cacheRebuilds.causes`                                        | object         | `afterCompaction`, `ttlExpired`, `modelChanged`, `unexplained`; each `{count, costUsd, avoidableUsd}` (`avoidableUsd` only for `ttlExpired`)            |
| `analysis.cacheRebuilds.idleCompaction`                                | object         | `ttlExpired` rebuilds split into `eligible`, `oldVersion`, `fiveMinuteCache`, `belowThreshold`, `unknownVersion`; each `{count, costUsd, avoidableUsd}` |
| `analysis.compactions.idleInferred`                                    | number         | Compactions at least 50 minutes after the last request before them                                                                                      |
| `analysis.cacheTtlWhatIf`                                              | object         | `sessions`, `rebuildsCovered`, `savingsUsd`, `extraWriteUsd`, `netUsd` for `promptCacheTtl: "1h"`                                                       |

## `filters`

No raw path or branch name is written, so the JSON stays safe to keep.

| Field     | Type           | Meaning                                                    |
| --------- | -------------- | ---------------------------------------------------------- |
| `folders` | number         | How many `--cwd` folders were given (0 = no folder filter) |
| `branch`  | string or null | 8-character hash of the `--branch` name, or `null`         |
| `since`   | string or null | As given                                                   |
| `until`   | string or null | As given                                                   |

## `sessions[]`

One entry per session with at least one matching message. All figures count
**only the matching messages**.

| Field       | Type    | Meaning                                                                                      |
| ----------- | ------- | -------------------------------------------------------------------------------------------- |
| `id`        | string  | 8-character hash of the session id                                                           |
| `first`     | string  | Timestamp of the first matching message                                                      |
| `last`      | string  | Timestamp of the last matching message                                                       |
| `messages`  | number  | Matching API messages (deduplicated)                                                         |
| `toolCalls` | number  | Tool calls in those messages                                                                 |
| `tokens`    | object  | `input`, `cacheWrite`, `cachedRead`, `output`                                                |
| `costUsd`   | number  | Cost of those messages at list price                                                         |
| `partial`   | boolean | `true` if the session also has messages outside the filters (another branch, folder or time) |

## Filters

- `--cwd PATH` (repeatable): a message matches when its working folder is
  PATH or inside it. Both sides are resolved to real paths first, so relative
  paths and symlinks work. `/work/app` does not match `/work/app2`.
- `--branch NAME`: a message matches when Claude Code recorded it on that git
  branch (the `gitBranch` field on each message). If no message in range has
  that field, the report stops with an error instead of counting everything.
- `--since` / `--until`: `YYYY-MM-DD` or an ISO 8601 date-time with a time
  zone. A date-only `--until` means the end of that day, local time.

`--share` files never contain `sessions`.
