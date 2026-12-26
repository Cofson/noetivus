---
id: model-choice-by-work-type
title: Recommend a model per type of work, and measure whether the switch held
status: draft
version: 1
---

# Recommend a model per type of work, and measure whether the switch held

## Goal

The report already says, in general terms, "run subagents on a cheaper model"
and "pick the model at the start of a task" (`subagent-model`, `main-model` in
`src/claude-recommendations.js`). Users still have to work out which of their
own work belongs on which model, and nothing tells them afterwards whether the
cheaper model did the work as well.

This spec makes the report:

1. group usage into types of work it can recognise from transcript data,
2. show, per type, what it cost on the models actually used and what the same
   tokens would cost on the other models at list prices,
3. name the types where a cheaper model is worth a trial, with the evidence,
4. measure a trial: cost before and after per type, plus the team's own answer
   on whether the work still got done.

A first real case: on 2026-12-25 three scheduled tasks in one setup were moved
from Opus to Sonnet. The trial flow in this spec is how that switch gets judged.

## Non-goals

- Switching models automatically, or editing anyone's settings.
- Judging output quality from transcripts. Quality comes from the people who
  used the result; the report only records their answers.
- Claiming savings from repricing. A repriced figure is a what-if: another
  model would use a different number of tokens.
- Any network call. The report stays local and read-only.
- Reading prompt or response text to classify work. Classification uses
  metadata only (see REQ-001).

## Requirements

- REQ-001: Assign every request to one work type, using metadata only:
  `scheduled` (headless or SDK entrypoint, no interactive user turns),
  `subagent:<type>` (the subagent type name), `explore` (most tool calls in
  the chain are reads, searches or web fetches, and it makes no edits),
  `edit` (the chain edits or writes files), `other`.
  - The first matching rule wins, in the order above.
  - The rule that assigned each type is shown in the report, so a user can
    see why a session landed where it did.
  - Requests with too little metadata go to `other`, never to a guessed type.
- REQ-002: For each work type, report requests, sessions, tokens by type
  (input, cache write, cache read, output), cost in USD on the models used,
  and the share of total cost.
- REQ-003: For each work type, reprice the same token counts at list prices on
  each other current model family (Opus, Sonnet, Haiku), and show the
  difference. Label every repriced figure "what-if, same tokens", and never
  add it to a savings total.
- REQ-004: Flag a work type as a trial candidate when all hold: it ran mostly
  on a premium model, it is at least 5% of total cost, and it shows
  low-complexity signals (for example `explore` or a read-only subagent, short
  outputs, few tool errors). Each flag carries its evidence, a confidence
  level (low, medium, high) and the suggested model.
  - `scheduled` and `subagent:<type>` flags name the exact place to change the
    model (the task's model setting, the subagent's `model:` frontmatter).
  - Types with many tool errors or long outputs on the premium model are not
    flagged, and the report says why.
- REQ-005: Record a trial: `--trial start <type> --model <model>` writes the
  type, the model, the start date and the baseline figures from REQ-002 to a
  local JSON file. Nothing is changed in Claude Code.
- REQ-006: Judge a trial: `--trial check <file>` compares the trial period with
  the baseline for that work type only, normalised per session and per
  request, and asks three questions (did the work get done as well; did it
  need more fixes or reruns; keep the change). Answers can also be passed as
  flags for teams that collect them elsewhere.
  - Verdict `keep` only when cost per session went down and the answers say
    the work got done as well. Verdict `revert` when the answers say it did
    not, whatever the cost. Otherwise `inconclusive`, with the reason.
  - Fewer than 5 sessions in either period gives `inconclusive` and says so.
- REQ-007: The share file gains the per-type figures from REQ-002 to REQ-004
  and any trial verdicts. It still holds no prompts, responses, file paths,
  project names or session IDs; subagent type names are included only if
  `--share-subagent-names` is set, otherwise they are hashed like sessions.
- REQ-008: Text and JSON output both include the new section. Existing report
  fields keep their names and values, so earlier share files still merge and
  compare.

## Acceptance

- Fixture transcripts covering each work type produce the expected type,
  with the assigning rule shown (REQ-001).
- Per-type costs sum to the report's total cost within rounding (REQ-002).
- Repriced figures appear only under a "what-if" label and in no savings
  total (REQ-003).
- A fixture with an `explore` chain on Opus at 10% of cost is flagged with
  Sonnet or Haiku suggested; one with many tool errors is not flagged, with
  the reason (REQ-004).
- `--trial start` then `--trial check` on fixtures yields `keep`, `revert`
  and `inconclusive` in the cases REQ-006 describes.
- The share file of a fixture run contains no prompt text, path, project name
  or session ID, and no subagent name unless the flag is set (REQ-007).
- `--merge` and `--compare` on share files from before this change still work
  (REQ-008).

## Open questions

- Is the headless or SDK entrypoint recorded reliably enough in transcripts to
  detect `scheduled`, across Claude Code versions? Check against real
  scheduled-task transcripts before implementing REQ-001.
- Should the trial questions be asked of each developer (team report) or once
  by the person running the trial? Default here: once, with an option to
  collect per developer later.
