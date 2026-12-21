---
description: >-
  Rules and templates for a program of several specs and for tasks that span several agent chats: the README,
  baselines, rechecking later specs, the handoff, parallel chats, follow-ups and the pull request. Read when a
  program has more than one spec or the tasks need more than one chat.
---

# Programs and long implementations

Read this when the work is a program folder with several specs, or when the tasks won't fit in one agent chat.
Everything in [SKILL.md](SKILL.md) still holds; this file adds what a single short spec doesn't need.

## The program README

Each status cell holds the first word or two of that document's Status line, and the checker compares them. A Lite
child shows the state of its `spec.md` under Requirements and `Lite` under Design and Tasks.

```markdown
# <Program title>

Status: <Discovery, Planning, Implementing or Done> (<date>)

<One paragraph: the goal and why now.>

| Spec | Folder | Requirements | Design | Tasks | Depends on |
|---|---|---|---|---|---|
| A. <title> | `a-<slug>/` | Draft | | | |

## Baselines

| Name | Commit | What it is |
|---|---|---|
| <The Spec A result> | `<hash>` | <The last commit of Spec A's tasks; later specs compare against it> |

## Follow-ups

| Item | Found in | Why it waits |
|---|---|---|
| <A bug or cleanup that no spec covers> | <task ID or Qn> | <the reason, and who picks it up> |

## Out of scope

- <Item>, because <reason>.
```

## Baselines and order

Later specs build on earlier ones, and their checks compare against earlier results. Those comparisons go
wrong when the order changes.

- Name each baseline by its role, such as "the last commit of Spec A's tasks" or "the commit before this
  spec's first task", and record its commit in the README's Baselines table as soon as it exists.
- When a spec is inserted, reordered, or lands differently from its plan, recheck every later spec before its
  first task. At the new predecessor's last commit, rerun its research scripts and reread its Depends on,
  baselines, file lists, counts and Done whens. Fix what changed, following
  [Changing an approved document](SKILL.md#changing-an-approved-document).
- A spec written while an earlier spec is still in progress describes a predicted state. Approve its tasks only
  after that recheck at the earlier spec's last commit.
- When a later spec renames or deletes files that an earlier spec's checks read, rerun those checks and fix
  them in the later spec's task. A check that must keep holding after the merge belongs in the repo as a test
  or lint rule (Guards in the [design template](templates.md#designmd)).

## Threads and the handoff

A chat that runs long gets summarized and loses detail. Split the tasks into threads, each a range of tasks
that ends where the next thread needs only files: commits, evidence, Status lines and a progress log.

- Write `handoff.md` ([template](#handoffmd-template)) when the tasks are approved: the thread plan, the
  start and end steps, the rules in force, the gotchas and the progress log.
- Keep a thread to a range one chat can finish without being summarized. Write a new spec in its own chat,
  not inside an implementation thread.
- Each thread starts by checking the branch, HEAD and last Done task against the progress log, and stops on
  any mismatch. It then reads its first task, the requirement rows it implements and the design sections it
  names.
- Each thread ends with the next thread's prompt in one block that holds only what to paste. Setup that the
  next agent can do or check itself goes into the prompt. Anything only the user can do goes above the block,
  as a list.
- The rules in force live in one list in the handoff. When a rule changes, edit its line there and in the next
  prompt; never add a second, opposite rule. A rule that changes how a task is checked also changes that task.
- Group gotchas by topic, one line each. A progress log row stays short and points to them instead of
  repeating them.
- A standing go-ahead goes in the prompt together with what still goes to the user: an unclear requirement, a
  Done when that can't be met, a fact that contradicts the design, and any change that sends a document back to
  In review.
- Stage changed paths by name, and compare them with `git status` before each commit.

### handoff.md template

It lives in the program folder, or in the spec folder for one spec.

````markdown
# <Program>: implementation handoff

Status: Draft

<One paragraph: the specs it covers, and that it carries the work across chats.>

## Thread plan

Each thread does one range of tasks and stops at its last one. A break falls where the next thread needs only
files: the commits, the evidence, the Status lines and the progress log.

| Thread | Tasks | Ends at |
|---|---|---|
| 1 | <Spec A 1.1 to 2.3> | <the Spec A result> |

## Start of every thread

1. Check that the branch, HEAD and the last Done task match the last progress log row. Stop on any mismatch.
2. Read the rules in force and the gotchas below.
3. Start what the checks need, such as servers and baseline checkouts, or check that they run.

## End of every thread

1. The range's last task is Done: committed, its evidence saved, its Status set, and the checker passes.
2. Add one row to the progress log. Move anything new into the rules in force or the gotchas.
3. Stop the servers and sessions this thread started.
4. End the final message with the next thread's prompt in one `text` block that holds only what to paste.
   Anything the user must do first goes above the block.

## Rules in force

- <One line per rule: allowed commands, the commit routine, what still goes to the user. When a rule changes,
  edit its line; never add a second, opposite one.>

## Gotchas

### <Topic>

- <What happens, and what to do instead.>

## Progress log

| Thread | Date | Last Done task | Result commit | Decisions | Notes |
|---|---|---|---|---|---|
| 1 | <YYYY-MM-DD> | <A 2.3> | `<hash>` | <Q12 to Q15> | <one or two sentences> |

## Prompt for the next thread

```text
Continue <program> with thread <n>: <tasks>, ending at <where>. Read <path>/handoff.md first, and follow its
start steps. Worktree: <path>. Last Done task: <ID>, commit <hash>. Then read the first task, the requirement
rows it implements and the design sections it names. Baseline: <commit> on port <n>. Rules in
force: <the ones these tasks touch>. Gotchas for these tasks: <each in a sentence>. Go with the recommended
option on small calls; ask me when a requirement is unclear, a Done when cannot be met, or a fact contradicts
the design.
```
````

## Parallel chats

Two chats on one program share its files.

- Two chats that implement at the same time each work in their own git worktree and branch
  (`git worktree add`), and one chat merges the branches in task order. Install dependencies in each worktree;
  never symlink `node_modules` or build output from another checkout, because a run then mixes configurations.
- Give each chat its own port, browser session and scratch folder.
- Keep one writer per shared file, such as `discovery.md` or `handoff.md`. Otherwise claim the next decision
  number in the handoff before using it.
- Check HEAD and the shared files' modification times before editing them.

## Follow-ups

A bug or cleanup found on the way that no spec covers keeps today's behavior and goes in the README's
Follow-ups table, with where it was found and why it waits. Don't leave it only in a decision or a gotcha. The
pull request description lists the follow-ups.

## The pull request

For one pull request that carries several specs:

- Every spec is Done, with its final review clean, or the description says which are not and why.
- Testing claims in the description are rerun at the head commit, not copied from the progress log.
- The diff carries no spec IDs, evidence paths or baseline hashes in code or repo docs.
