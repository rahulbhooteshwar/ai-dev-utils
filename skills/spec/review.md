---
description: >-
  Spec reviews: when a document gets an independent review, the review file and how to answer its findings,
  what the checker enforces, the reviewer prompt, and the final review that ends the spec. Read when asking
  for, writing or answering a review.
---

# Reviews

A review is done by someone who did not write the document: a different model if you can start one,
otherwise a fresh agent session, otherwise the user. The reviewer reads the document and the files it cites,
not the chat that wrote it.

## When

- **Before approval:** offer a review of each Standard document before asking the user to approve it, with the
  [reviewer prompt](#reviewer-prompt). It is required for the `design.md` and `tasks.md` of a Standard child in
  a program.
- **Final:** once every task is Done and `tasks.md` or `spec.md` is Verifying ([Final review](#final-review)).

Two flagged rounds on the same document, then stop and ask the user.

## The review file

Save it as `reviews/<target>-r<round>-<reviewer>.md` in the spec folder. `<target>` is `requirements` (also for
`bugfix.md`), `design`, `tasks`, `spec` or `final`; `<reviewer>` is a short lowercase name such as `glm` or
`session`.

```markdown
# Review: <target>, round <k>

Reviewer: <model or person>
Date: <YYYY-MM-DD>
Reviewed: <each file read, and the commit, or the draft's date when the spec folder is not in git>

## Findings

| ID | Severity | Where | Finding | Answer |
|---|---|---|---|---|
| F-1 | blocker, major or minor | <file:line> | <what is wrong, its evidence (command output or file:line), and the smallest fix> | <the author's answer> |

Verdict: APPROVE, APPROVE WITH CHANGES or REWORK
```

The reviewer writes everything but the Answer column. A review with no findings keeps the empty table.

## Answering findings

Start each answer with one of these words and a colon, then give the proof or the reason:

- **FIX:** what changed, and the recheck that shows the problem is gone. The proposed fix is a suggestion.
- **CONTEST:** a `file:line`, command output or Decided row the reviewer could read. Never contest a
  comprehension gap: if the reviewer misread the document, the document is unclear, so fix it.
- **ESCALATE:** the question as put to the user. It stays open until the user rules; then replace it with FIX
  or CONTEST and add `Decided <date> by <name>`.
- **DECLINE:** the reason. Only for a minor finding.

Never change a severity. You wrote the document under review, so a wish to contest is not evidence. A ruling
that changes a requirement, what users see, or narrows a Check goes to the user
([Changing an approved document](SKILL.md#changing-an-approved-document)).

## What the checker enforces

For each file in `reviews/` named as above: Reviewer, Date and Verdict lines; severities blocker, major or
minor; answers that start with one of the four words, and DECLINE only on a minor. Once the target is accepted
(the document is Approved or later, or for `final`, the spec is Done), every finding has an answer and none is
still ESCALATE. Other files in `reviews/` are not checked. The checker can't judge whether a proof convinces;
that is the author's and the user's call.

## Reviewer prompt

Paste this into a fresh chat or another model, filled in:

```text
Review <spec folder>/<document> as a <target> review, round <k>. Read the document and every file it cites;
you have not seen the chat that wrote it. Check: <what to check, from the list below>. Write
<spec folder>/reviews/<target>-r<k>-<reviewer>.md in the format in <skill folder>/review.md. Give each finding a
severity (blocker, major or minor), a file:line or command output as evidence, and the smallest fix. Don't
edit anything else. Reply with the file path and the verdict.
```

What to check:

- **Requirements (`requirements.md`, `bugfix.md`, or the requirements in `spec.md`):** the list in
  [Workflow](SKILL.md#workflow) step 4, and that each Check could fail.
- **`design.md`:** the red flags in [architecture-taste.md](architecture-taste.md), and that Blast radius names
  every consumer outside the diff and proves the fact the change is safe because of.
- **Tasks (`tasks.md`, or the tasks in `spec.md`):** each task can be built without a material decision the
  spec doesn't make (a schema, an API, a dependency, behavior users see, an edge case with more than one sane
  answer), and the Done whens run before approval show what their tasks claim.
- **Readability (every document, `minor`):** flag comma-chained walls listing three or more problems, files or
  steps, stacked or nested parentheticals hiding rationales or caveats, and single-sentence multi-step `Check`
  cells that should use `<br>` steps or sub-tables ([Writing](SKILL.md#writing)).

## Final review

Give the reviewer the full diff from the base to the head in each repo, the requirements, the design and the
evidence. The reviewer checks that:

- each After shows its Expected value and could have come from its Command at the head;
- each test drives the code the way its users do;
- each check samples everything its requirement covers;
- the final behavior, the integration between parts, and the code match the design;

and lists every Delegated change and decision for the user to confirm.

A Lite spec may run its final review as a self-check against the same list, unless the user asks for an
independent one: write `Reviewer: self` and list the evidence files you read under `## Verification review`.

Each actionable gap becomes a new task in a last `## Phase <n>: Review fixes` (in `spec.md`, a task after the
others), with the usual fields and its own evidence. Existing task IDs never change. Set `tasks.md` (or
`spec.md`) back to Implementing, do the new tasks, and review again at the new head. A clean review leaves the
tasks as they are: write `## Verification review` ([template](templates.md#tasksmd)), name the final review file
under Review, and set Status: Done.
