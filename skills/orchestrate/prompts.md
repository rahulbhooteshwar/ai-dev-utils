---
description: >-
  The prompts the orchestrator sends executors: the rules every prompt carries, then one template per kind
  (research, spec review, implement, verify, code review, fix round, final review, minor fixes, pull request
  text). Read before writing an executor's prompt file.
---

# Executor prompts

Fill the angle brackets, keep the rest as written, and save the prompt in the attempt's report folder. Never
add how many rounds are left. Review files follow the spec skill's [review.md](../spec/review.md).

## Every prompt

Put these lines at the end of every prompt:

```text
Rules:
- You are running in a Herdr terminal. Never close, kill, or send keys to any Herdr terminal/pane you did not
  create yourself in the same command. If a run leaves a pane behind, report its ID. Other agents run in
  sibling panes/terminals.
- Work only in <worktree or folder>. Change only <allowed paths, or "nothing">, plus the evidence files your
  tasks name, if you implement. Never push, never touch another branch, and never run git gc, prune or config.
- Write your results to <report folder> report files. Your reply's last line is exactly
  "<attempt> DONE", "<attempt> DONE_WITH_CONCERNS: <concerns>", "<attempt> BLOCKED: <reason>" or
  "<attempt> NEEDS_CONTEXT: <question>" — using the attempt name, not pane IDs. Write that same line to
  <report folder>/<attempt>.done as your very last step.
- If something is unclear, stop with NEEDS_CONTEXT rather than guess.
```

## Research

```text
Research <question> for <spec>. Read the agent instructions of each repo you touch first. Write
<report folder>/digest.md: each fact on its own line with its repo/path:line and a short excerpt, opened before
you cite it. A count that sizes the work comes from a saved script that parses the code, not a text search.
Say what you could not find. Do not propose a design.
```

## Spec review

```text
Review <spec folder>/<document> as a <target> review, round <k>. You have not seen the chat that wrote it; read
the document and every file it cites. Check: <for a fact-check, every factual claim and cited line against the
code; otherwise the list for this document in review.md, or for an adversarial pass, try to prove the document
wrong>. Write <report folder>/<target>-r<k>-<reviewer>.md in the format of review.md. Give each finding a
severity (blocker, major or minor), a file:line or command output as evidence, and the smallest fix.
<For a delta round: the prior round is <file>; say for each of its findings whether it is resolved.>
```

## Implement

```text
Implement tasks <IDs> of <spec folder>, in the worktree <path> on branch orchestrate/<spec>/<attempt>. Read
those tasks, the requirement rows they implement, the design sections they name and the handoff's rules in
force; read more of the spec wherever that is unclear. Take the tasks in order. Add no export, overload, alias
or parameter that no caller in these tasks uses. For each: run its Done when before and after the change, save
evidence/<task-id>.txt in the spec folder under ## Command, ## Expected, ## Before and ## After headings, each
command's whole output pasted as printed with its command line and exit code (save long output whole under
evidence/<task-id>/ and quote from it; never cut it with tail, head or grep), and commit the code as one commit
per task in the repo's convention, with no attribution lines. When you change a file that an earlier Done task
changed, rerun that task's Done when and replace its After. Don't edit the spec's other files; the orchestrator
sets the Status lines. Install dependencies in this worktree; never symlink them. Use port <port> and scratch
folder <folder>. Unit tests never call external services; run them offline or with external calls stubbed. Write
<report folder>/report.md with the commits, the evidence files and a ## Known gaps list (every input, state or
new warning you found that may break a requirement or a repo rule, fixed or not, or "none"); reply
DONE_WITH_CONCERNS when it isn't none. If the spec is wrong or a Done when can't be met, stop with NEEDS_CONTEXT
or BLOCKED instead of changing the spec.
```

## Verify

```text
Verify <attempt> of <spec folder>, phase <n>, read-only, in the worktree <path> at commit <head>. Use
<scratch folder> for anything you run. Check each of the requirements <IDs> against the diff from <base> to
<head> with a command and its output, never from the implementer's notes, and write
<report folder>/phase-<n>-verify-r<k>-<reviewer>.md in the format of review.md, one finding per requirement that
fails. Run each live check once. Do not edit any file in the worktree.
```

## Code review

```text
Review the code of <attempt>, the diff from <base> to <head> in <worktree>, read-only. Judge design,
correctness, tests and the repo's conventions against tasks <IDs> of <spec folder>. In a copy under
<scratch folder>, apply one mutant per requirement the tests claim and run the tests; a mutant that survives
is a finding. Write
<report folder>/phase-<n>-code-r<k>-<reviewer>.md in the format of review.md: each comment as a finding with a
severity, its file:line, and the fix.
```

## Fix round

```text
Fix these findings from <review file> in the worktree <path> on branch orchestrate/<spec>/<attempt>, as new
commits on its head:
<one line per finding: its ID, then the change, naming one file, one symbol and the result to observe; never
"X or Y">
Change nothing else. Rerun the Done when of every task whose files you changed and replace its After, with each
command's whole output, its command line and exit code. Write <report folder>/report.md with one line per
finding ID and the commit that fixes it, and a ## Known gaps list (every input, state or new warning that may
break a requirement or a repo rule, or "none"); reply DONE_WITH_CONCERNS when it isn't none.
```

## Final review

```text
Run the final review of <spec folder>, as review.md "Final review" describes, over the full diff from <base> to
<head> in each repo, the requirements, the design and the evidence. Write <report folder>/final-r<k>-<reviewer>.md
in the format of review.md. List every Delegated change and decision for the user to confirm.
```

## Minor fixes

```text
For each minor finding listed below from <review file>, prepare an answer as review.md "Answering findings"
says: FIX with the change made in <spec folder> and its recheck, or DECLINE with the reason. Write the answers
to <report folder>/answers.md, one line per finding ID; do not edit the review file. Don't touch a blocker or
major finding, and don't change a severity.
```

## Pull request text

```text
Draft the pull request title and description for <spec>, from the requirements, the evidence, the final review
and the diff from <base> to <head>. Follow the repo's pull request rules. List the accepted changes and the
follow-ups. Testing lists only checks rerun at <head>, with their output. Write it to <report folder>/pr.md; do
not open the pull request.
```
