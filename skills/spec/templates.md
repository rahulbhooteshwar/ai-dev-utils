---
description: >-
  Skeletons for every spec document: discovery, requirements, bugfix, design and its diagrams, tasks, the Lite
  spec.md, evidence files and changes after approval. Read when creating one of them or adding its
  verification review.
---

# Templates

Copy a skeleton, then delete any section that would be empty. Angle brackets are placeholders. The shareable
`prd.md` has its own guide and template: [prd.md](prd.md#template). The program README and `handoff.md` are in
[programs.md](programs.md).

Contents: [discovery.md](#discoverymd), [requirements.md](#requirementsmd), [bugfix.md](#bugfixmd),
[design.md](#designmd) and its [Diagrams](#diagrams), [tasks.md](#tasksmd), [spec.md (Lite)](#specmd-lite),
[evidence/&lt;task-id&gt;.txt](#evidencetask-idtxt), [Changes after approval](#changes-after-approval).

A Status line is one line of at most 120 characters: the state, and for Approved the date and the approver. Every
document moves from Draft to In review to `Approved <date> by <name>`. `tasks.md` (or `spec.md` for Lite) then moves to
Implementing when its first task is Done, to Verifying when its last one is, and to Done when the final review
comes back clean.

## discovery.md

```markdown
# Discovery: <program>

Status: Draft

## <Topic>

<Facts as short sentences or a table, each with its source: `repo/path:line`, a query with environment and
date, a PR link. A count names the saved script that produced it and the commit, versions and configuration it
ran against.>

## Open questions

### Decided

A decision the agent took under the user's standing go-ahead says Delegated, and stays so until the user
confirms it in the final review.

| ID | Question | Decision | Applies to |
|---|---|---|---|
| Q1 | <question> | <answer>. Decided <date> by <name> | R-3 |
| Q2 | <question> | <answer>. Delegated <date>: the recommended option, under <name>'s go-ahead of <date> | D-2 |

### Open

| ID | Question | Recommendation | Unblocks |
|---|---|---|---|
| Q2 | <question> | <recommendation and why> | R-5 |
```

## requirements.md

```markdown
# <Spec title>: Requirements

Status: Draft

<One or two sentences: what users or operators cannot do today, and what changes. With three or more problems,
list them in a `Problem | Where` table instead. Link discovery.md if there is one.>

## Functional

| ID | Requirement | Source | Check |
|---|---|---|---|
| R-1 | WHEN <trigger>, THE <system> SHALL <response>.<br><Use `<br>` lines for `(a)` and `(b)` clauses, and `Basis:` and `Note:` sentences instead of stacking parentheticals.> | <source or Qn> | <command or observation, what it samples (routes, states and themes; endpoints and roles; inputs and flags), and its expected result. For several steps: `1. ...<br>2. ...`, each with its expected result.> |

<A requirement that covers a list, such as checks, roles, indexes or endpoints, names the list and points to a sub-table under Functional that holds its items.>

## Non-functional

| ID | Requirement | Source | Check |
|---|---|---|---|
| N-1 | THE <system> SHALL <quality: performance on the largest real data, security, repo conventions>. | <source> | <check> |

## Non-goals

- <Item>, because <reason>.

## Open questions

| ID | Question | Recommendation | Unblocks |
|---|---|---|---|
```

## bugfix.md

Replaces `requirements.md` for a bugfix spec.

```markdown
# <Bug title>: Bugfix

Status: Draft

<Who hits the bug and how often, then the reproduction steps as a numbered list. Link the ticket or report.>

## Current behavior

| ID | Behavior | Source | Check |
|---|---|---|---|
| C-1 | WHEN <condition>, THEN the system <wrong result>. | <ticket, log, query> | <command that reproduces it today> |

## Expected behavior

| ID | Requirement | Source | Check |
|---|---|---|---|
| R-1 | WHEN <condition>, THE <system> SHALL <right result>. | <source> | <the check that fails today and passes after the fix> |

## Unchanged behavior

| ID | Requirement | Source | Check |
|---|---|---|---|
| U-1 | WHEN <nearby condition>, THE <system> SHALL CONTINUE TO <what already works>. | <source> | <check that passes before and after the fix> |

## Non-goals

- <Item>, because <reason>.
```

## design.md

The design doc. The steps in [Writing the design doc](SKILL.md#writing-the-design-doc) fill these sections in order.

```markdown
# <Spec title>: Design

Status: Draft

| | |
|---|---|
| Authors | <names> |
| Repos | <each repo: name, host, base branch; say why a repo is touched when it is only one step. One repo per line, joined with `<br>`; with more than two repos, use a sub-table below this header instead> |
| Design | <for a change users see: a Figma link with frame names, a mockup or a probe screenshot, and the sibling app or service it follows> |
| Data | <optional: the environment the counts come from, and the date> |

## Introduction

<What this design accomplishes and for whom, in one paragraph.>

### Terms

<Only when two names could be read as one thing, such as host and environment. Delete this section if unused.>

| Term | Meaning in this spec |
|---|---|
| <term> | <what it means here, and what it does not mean> |

### How it works today

<The current flow with real file, table and command names, each step cited (`repo/path:40-72`, a query with
its date, a PR). Skip for greenfield work.>

### What this removes

<Code, tables, flags or paths the change deletes or retires. For each deleted file, export or endpoint, every
importer or caller, found by resolving imports (relative ones included) or with the type checker, and the
command that found them.>

## High-level design

<The components and how they connect, in one paragraph, then one colored Mermaid diagram if it adds
something. Then the main flow end to end: trigger, coordinator, each call in order, what is stored, how it
completes or fails. Covers R-1, R-2.>

### Alternatives considered

<At least two structurally different shapes. For each: the shape in two or three sentences, its public
interface, what it hides, and why it won or lost.>

### Key decisions

| ID | Decision | Why | Evidence |
|---|---|---|---|
| D-1 | <what was chosen> | <the reason in plain words> | <`file:line`, query, PR, or Decided <date> by <name>> |

## Low-level design

### Usage

<Two or three real call sites for the new behavior (a UI hook, a resolver, a CLI call). The interfaces below
are derived from these.>

### Interfaces and shared state

<Types, function signatures, API schema, tables and columns, file formats, each marked new, changed or
unchanged.>

### State and surfaces

<Only when an item has states that several surfaces read or write: one row per state, one column per surface
(what it shows, what it saves), and the check for each cell.>

| State | <surface> | <surface> | Check |
|---|---|---|---|

### Behavior parity

<Only for a move from one library, component, API or service to another: one row for each thing callers use.
Fill the New column from a probe that runs the new one, not from its types or docs.>

| Old | Behavior callers rely on | New, as observed | Decision |
|---|---|---|---|
| <component, endpoint or function, `file:line`> | <defaults, events, keys and focus, errors, ordering, sizes> | <what the probe showed, and the probe's path> | <Same; adapted in `<file>`; or a change users will see [Qn]> |

### <Component name> (`<path>`)

<What it owns, its inputs and outputs, its invariants, its failure behavior. For UI: props, state, and the
loading, error and empty states.>

### Design review

<Each red flag from architecture-taste.md that applies and how the design resolves it, or "None found" with
one sentence per flag that came close.>

## Blast radius

| Consumer | Location | Breaks when | Likelihood | Cost | How it was checked |
|---|---|---|---|---|---|
| <consumer outside the diff, in this repo or another> | <file:line> | <what would break> | <low, medium or high, and its basis> | <what a break costs> | <the script, test or query that checked it> |

**Safe because:** <the one fact the change is safe because of.>

Proof: <the script or test run that proves it, with its output, or "unproven".>

## Rollout and rollback

<Order of operations and how each step is undone. Delete for pure code changes.>

## Verification design

Script: `<path>`, rerunnable, prints one line per check and exits non-zero on any failure.

| ID | Check | Type | Scope | Command or observation | Expected value comes from |
|---|---|---|---|---|---|
| R-1 | <what is observed> | Script, Unit, Component, Integration, App, or Manual | <what it samples, as wide as the requirement: routes, states (open menus, hover, errors) and themes; endpoints, roles and payloads; inputs and flags> | `<command>`; for App, `docs/verification/features/<feature>.md` step <n> | <source of truth> |

Guards: for each requirement that must stay true after the merge, the repo test or lint rule that fails when
it breaks. A check that lives only in the spec proves it once.

| ID | Repo test or lint rule | Fails when |
|---|---|---|
| R-4 | `<path to the test or rule>` | <what a later change would have to do to break it> |

## Open questions

| ID | Question | Recommendation | Unblocks |
|---|---|---|---|
```

### Diagrams

Add a Mermaid diagram to a design doc only when it shows something a paragraph can't (system context, branching control flow,
ordering across participants). Color nodes with `classDef` by component kind and place the diagram next to the
paragraph that introduces it.

Mermaid shrinks a diagram to the page width (about 880 px), so a wide one becomes unreadable. Keep every
left-to-right row to four nodes. For a longer flow, use `flowchart TD` with one `direction LR` subgraph per
stage, and link the subgraphs to each other rather than the nodes inside them, because Mermaid drops a
subgraph's direction when its nodes link outside it. Draw decisions as rounded `([...])` nodes, not `{...}`
diamonds, which add height, and keep labels to two short lines split with `<br/>`.

Start every diagram with the `neo` look, on the lines right after the opening fence:

```text
---
config:
  look: neo
---
```

Draw at most one edge between two nodes in a flowchart. GitHub routes a return edge on top of the forward one,
so its label covers the forward arrow. Put the loop in the node's label instead, as in "You approve?<br/>If
not, the agent revises".

## spec.md (Lite)

One file for a Lite spec ([Pick the level and type](SKILL.md#pick-the-level-and-type)). It moves through the
same states as `tasks.md`. Tasks run in order, so Depends on is optional, and Rollback is optional when undoing
a task means reverting its change.

```markdown
# <Spec title>

Status: Draft

<Goal: one or two sentences on what users or operators cannot do today, and what changes. With three or more
problems, list them in a `Problem | Where` table instead.>

## Requirements

| ID | Requirement | Source | Check |
|---|---|---|---|
| R-1 | <what the system does, in one sentence a check can prove> | <source or Qn> | <command or observation, what it samples, and its expected result. For several steps: `1. ...<br>2. ...`, each with its expected result.> |

## Non-goals

- <Item>, because <reason>.

## Approach

<A short paragraph: how it works today, with `repo/path:line` citations, the existing helpers, hooks and
constants the change reuses instead of rewriting, and what changes.>

## Open questions

<Decided and Open tables, as in [discovery.md](#discoverymd), when there are questions.>

## Tasks

#### 1 <Imperative title>
- Implements: R-1
- Changes:
  - `<file>`: <what changes in it>
  - `<file>`: <what changes in it>
- Done when:
  1. `<command>` prints <expected output>
  2. `<command>` prints <expected output>
- Evidence: `evidence/1.txt`
- Status: Pending
```

For a bug, replace Requirements with the three groups from [bugfix.md](#bugfixmd): `## Current behavior` (`C-n`),
`## Expected behavior` (`R-n`) and `## Unchanged behavior` (`U-n`). The first task adds a test that fails for
the bug's reason. Add [`## Verification review`](#tasksmd) as the last section after the final review comes back
clean.

## tasks.md

```markdown
# <Spec title>: Tasks

Status: Draft

A task starts when every task under Depends on is Done. `[Qn]` means it waits for that open question. One
reviewable change per task.

Repo rules:
- <repo and base branch, as in design.md>
- <allowed commands, toolchain, codegen or review flow>

## Phase 1: <name>

#### 1.1 <Imperative title>
- Depends on: none
- Implements: R-1, N-1
- Changes:
  - `<file or system>`: <what changes in it>
  - `<file or system>`: <what changes in it>
- Done when:
  1. `<command>` prints <expected output>
  2. `<command>` prints <expected output>
- Evidence: `evidence/1.1.txt`
- Rollback: <how to undo, or none>
- Status: Pending
```

Finished task:

```markdown
- Status: Done
  <What changed, in one line.>
  <How it was verified, in one line, naming the evidence file.>
```

A fix made after every task is Done, such as a final review or code review finding, goes in a last phase,
`## Phase <n>: Review fixes`, with the same fields and its own evidence. Existing task IDs never change, and
`tasks.md` goes back to Implementing.

Last section of `tasks.md` (or `spec.md`), added when the final review ([review.md](review.md#final-review)) comes
back clean:

```markdown
## Verification review

Reviewer: <model, agent session or person; self for a Lite self-check>
Date: <YYYY-MM-DD>
Result: pass
Review: <reviews/final-r<k>-<reviewer>.md, the clean final review; leave this line out for a spec with no reviews/ folder>

Checked:
- Each After shows its Expected value and could have come from its Command.
- Each test drives the code the way its users do.
- Each check samples everything its requirement covers.
- Delegated changes and decisions: <each one, confirmed by <name> on <date>, or none>.

Evidence read: <each evidence/<task-id>.txt file checked; required for a self-check>
```

## evidence/<task-id>.txt

Paste each command's whole output as it printed it, with its command line and the exit code the shell printed;
never retype a number or cut output with `tail`, `head` or `grep`. Save long output whole in
`evidence/<task-id>/`, for example with `{ echo "$ <command>"; <command>; echo "[exit $?]"; } >
evidence/<task-id>/<name>.log 2>&1`, and quote the lines that matter from it. Copy any other file the evidence
relies on, such as a screenshot or a report, into `evidence/<task-id>/`, because a path under `/tmp` is gone
after the next run or a reboot.

```markdown
## Command
<exact command, or the feature file and step that was driven>

## Expected
<expected output, and its source of truth>

## Before
<output before the change; "n/a: nothing existed yet" if so>

## After
<output after the change>
```

## Changes after approval

Last section of `requirements.md`, `bugfix.md`, `design.md`, `tasks.md` or `spec.md`, added the first time the approved
document changes. [Changing an approved document](SKILL.md#changing-an-approved-document) says which changes go
back to In review.

```markdown
## Changes after approval

| Date | Change | Why | Approval |
|---|---|---|---|
| <YYYY-MM-DD> | <what changed, naming the IDs> | <the finding, or Qn> | <Approved <date> by <name>, or Delegated <date> under <name>'s go-ahead> |
```
