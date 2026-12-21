---
name: orchestrate
description: >-
  Runs a spec from the spec skill through executor agents in Herdr: the main model writes the spec and
  makes every decision, cheaper executor agents research, review, implement and verify, each implementer in its
  own git worktree, and scripts check the role bindings and each candidate's scope. Use when the user asks to
  orchestrate a spec or a feature, to run a spec with agents or panes, or to go from spec to reviewed phases to
  verified implementation.
---

# Orchestrate a spec

You are the orchestrator and the gatekeeper. You write the spec and make the decisions. Executor agents in herdr
panes do the reading, checking and building, because your tokens are the scarce resource. The
[spec](../spec/SKILL.md) skill owns every file format: levels, documents, review files, evidence and
`handoff.md`. This skill owns roles, dispatch, worktrees, the gate and rounds. Scripts are in this skill's
`scripts/` folder.

## 1. Before anything

1. Run `node scripts/roles.mjs --check --orchestrator <your model>` (for example `claude-opus-5-5-medium` or
   `gemini-4-neon-medium`). When it exits 1, stop and tell the user what it printed; [config.md](config.md) says
   how to fix it. Never do an executor's work yourself instead.
2. Settle the spec folder before reading or creating `handoff.md`, as the spec skill's
   [Where specs live](../spec/SKILL.md#where-specs-live) says. A preference that names a folder answers it. When
   the bindings question in the next step is also open, ask both in one message.
3. Confirm the bindings. Take the `bindings: <hash>` line that `--check` printed and look for
   `Bindings confirmed: <hash>` among the rules in force in `handoff.md`. When that row exists, go on. When it is
   missing or the hash differs, show the `--check` lines in one message, flag any fallback, skipped reviewer
   candidate or "model not checked", and ask once: "Dispatch with these, or change one?" After the user confirms,
   record `Bindings confirmed: <hash>, <YYYY-MM-DD>` in the same list. Under **No spec**, with no `handoff.md`, ask
   once in chat and record nothing. Skip this step when the request names the models or a preference says "Don't
   confirm bindings." Don't confirm again per phase, and never for a panel's `roles.mjs list reviewer`.
4. Follow the facts and preferences it prints, and the rules under [Never](#never).
5. In `handoff.md` (the spec skill's template, created if missing), add to the rules in force: "Implementers
   commit one commit per task on local candidate branches `orchestrate/<spec>/<attempt>`; only the orchestrator
   moves accepted commits to <working branch>; candidate branches are never pushed." When the spec lives outside
   the repo, add: "Only the orchestrator commits spec files, in <spec folder>."
6. Before the first phase: every document the level needs is Approved, `check-spec.mjs` prints nothing on the
   spec and program folders, and no open `[Qn]` blocks the first phase.
7. To resume, read the last rows of the dispatch log in `handoff.md` and check that each open attempt's branch
   and worktree exist; recreate them from the recorded base if not.

## 2. Who does what

| Step | Who |
|---|---|
| Research | `researcher` writes a digest, each fact with `file:line`. You open any file a design decision rests on. |
| Writing requirements, design and tasks, or `spec.md` | You |
| Fact-check review of each document | `fact-checker` |
| Design and adversarial reviews, delta rechecks | `reviewer` |
| Blockers, majors, ESCALATE, and anything that narrows a Check | You, and the user where [Rulings](#7-rulings) says so |
| Minor findings, checker errors, formatting | `implementer` prepares each answer with its proof; you accept it or answer it yourself |
| Implementation, then the pull request text | `implementer` |
| Phase verification, and the Lite final review | `verifier`, or `reviewer` for a phase whose risk is ordering, shared state, or high-context cross-module reasoning (and for the Lite final review when a config fact marks `verifier` as a small model) |
| Code review, when the user asks for it, the Standard final review, and BLOCKED tasks | `reviewer` |
| Reading the gate output and the diff, deciding, and talking to the user | You |

Caps, the same for every spec: two flagged review rounds per document, one batch of clarifying questions (and
another only when an answer raises a question that changes the shape), and two fix rounds per phase. A clean
round doesn't count, and reviewers running in parallel on one draft are one round. When the next step would
pass a cap, stop and tell the user what was used and what one more step takes. Never show rounds left in a
prompt: a visible countdown makes a model wrap up early.

## 3. Running an executor

`node scripts/roles.mjs show <role> --orchestrator <your model>` prints a JSON object with `role`, `agent`, `model`, `args` and `command`. `agent` is the config kind (built-ins: `pi`, `cursor`, `claude`, `codex`, `agy`, `grok`, `grok-build`, `omp`, `opencode`; plus any custom `agents` key; aliases like `cursor-agent`/`claude-code`/`codex-cli`/`grok-build-cli`/`oh-my-pi`/`open-code` resolve to their canonical kind); `model` is passed to that adapter; `command` is the full argv the adapter built including the CLI executable as its first element (e.g. `omp`, `opencode`, `cursor-agent`, `claude`, `codex`, `grok`, `grok-build agent`); `args` is the arguments after the executable, kept for compatibility. The orchestrator must launch the exact `command` array from JSON, not just `args`, so the executable is not dropped. `orchestratorModels` only validates the `--orchestrator` value, not executors. Name each agent by its attempt,
`p<n>-<role>-a<k>`, or `s-<target>-<role>-a<k>` before the phases: herdr takes 1 to 32 characters, lowercase
letters, digits, `-` and `_`, starting with a letter. Write its prompt from [prompts.md](prompts.md) to a file
in the attempt's report folder, outside every worktree.

`herdr-app` owns visible panes; `hc` owns terminal I/O. The helper at `scripts/herdr-agent.mjs` wraps both.
Prefer the helper; use `herdr-app`/`hc` directly only for explicit layout control.

```bash
# Launch: full command argv items as separate words; records pane/terminal IDs from JSON
node scripts/herdr-agent.mjs launch --name <attempt> --cwd <worktree> --prompt-file <prompt file> -- <each item of command, as its own word>
# Wait for completion (default timeout 7200s)
node scripts/herdr-agent.mjs wait --terminal <terminal id> --timeout 7200
# Inspect
node scripts/herdr-agent.mjs status --terminal <terminal id>
node scripts/herdr-agent.mjs read --terminal <terminal id> --lines 200
# Close when done
node scripts/herdr-agent.mjs close --terminal <terminal id> --pane <pane id>
```

Equivalents without the helper: `herdr-app do terminal.open --folder <worktree> --place right --name <attempt> --argv <json-array from command>` returns `{pane,terminal}`; `hc label <terminal> attempt=<attempt>`; `hc send <terminal> "$(cat <prompt file>)" --json`; `hc wait <terminal> --timeout 7200 --json`; `hc get <terminal> --json`; `hc read <terminal> --lines 200`; `hc kill <terminal> --json`; `herdr-app do pane.close --pane <pane id>`.

Pane layout: use `herdr-app ls` and `herdr-app status` to inspect. For deterministic placement, use `herdr-app do pane.split --direction right --pane <id> --argv '<json from command>'` for explicit split control and `herdr-app do pane.resize --direction right --pane <id> --px 40` to adjust. `terminal.open` creates the pane in the active tab; for deterministic placement use `pane.split` with `argv` set to the `command` JSON array and then label/send via `hc`, but prefer the helper.

- Write each item of `command` out as its own word, such as `pi --model <model> --thinking high` (the binary is the first element). Never put them in
  one shell variable: zsh passes it as a single argument, and the agent fails to start. `args` excludes the binary and must not be used alone to launch, or the executable is dropped.
- After the prompt, check status to confirm it is working. One that never starts is a failed attempt:
  record it and launch again or escalate.
- Start the wait once and await its exit. Never poll in a loop or sleep. Restart a wait only
  after a read shows the agent working again, because a wait on an idle terminal returns at once.
- A wait can end early when its pane moves, and an agent running a background task can read idle before it
  finishes. Check the report file before moving on or closing the pane; if it is missing, read the terminal and wait.
- When the wait returns blocked, read the terminal. Approve only actions inside the dispatch's allowed paths;
  otherwise answer no and say why.
- Take the result from the files the prompt asked for, never from the reply alone. The reply's last line is
  `<attempt> <STATUS>: <reason>`. Answer NEEDS_CONTEXT, or record a Qn. Answer BLOCKED with more context, the
  `reviewer`, a smaller task or a spec ruling, never the same model with no change.
- Close only the panes this run created, and check that none is left.

## 4. Planning

1. Dispatch research to `researcher` when the spec needs facts from code or data you haven't read. Use the
   product yourself (run it, read its screens) before writing anything users will see.
2. Write the documents with the spec skill, at the level it picks. Implementers see only the spec, not your
   research, so when size alone picked Lite, say so and offer Standard.
3. Review every document before approval, in parallel: `fact-checker` and `reviewer`, and a second
   `reviewer` prompt for an adversarial pass when the spec has an adversarial core (concurrency, security, data
   loss). A Lite `spec.md` gets one review. Copy each review file into the spec's `reviews/`.
4. Answer the findings as the [table](#2-who-does-what) splits them. Before you accept or contest a blocker or
   major, check the claim yourself: open the file or rerun the command. Reviewers can be wrong.
5. Send a delta round to the `reviewer` with the prior review file.
6. Ask the user to approve each document, as the spec skill says, and confirm with them before the first phase.

## 5. Phases

**Dispatch log.** Before each launch, add one row to `## Dispatch log` in `handoff.md`, and fill its result
when the attempt ends:

```markdown
| Attempt | Role, model | Tasks | Base | Branch and worktree | Allowed paths | Result |
|---|---|---|---|---|---|---|
| p1-implementer-a1 | implementer, <model> | 1.1 to 1.3 | `<commit>` | `orchestrate/<spec>/p1-implementer-a1`, `<path>` | `src/report/`, `test/report/`, `docs/specs/report-export/evidence/` | <DONE at `<head>`, accepted> |
```

**Worktrees.** If a repo isn't in git, ask the user before making a baseline commit.

- Each implement attempt gets a worktree on a private branch from the recorded base:
  `git worktree add -b orchestrate/<spec>/<attempt> <dir> <base>`. The implementer commits one commit per task
  there. If the user's own checkout is dirty, record that and leave it alone.
- Reviewers and the verifier get a detached worktree at the candidate head (`git worktree add --detach <dir>
  <head>`), never the user's checkout, and a scratch folder for anything they run. After each review,
  `git -C <dir> status --porcelain` must print nothing; otherwise that review attempt fails.
- A worktree isolates files and the index, nothing else. Each installs its own dependencies (never symlink
  `node_modules` or build output), and each attempt gets its own port, browser session and scratch folder.
  Databases, containers and agent config stay shared: tests that write state use disposable copies, and
  anything that can't be copied has one writer at a time, named in the dispatch log.
- Executors never touch other branches and never run `git gc`, `prune`, `config` or `push`. One implementer
  per spec at a time; implementers on different specs run in parallel only when their allowed paths don't
  overlap.
- Closing an attempt removes its worktree, and a rejected attempt's branch.

**Each phase:**

1. Add the dispatch row with the allowed paths from the tasks' Changes and the design. When the spec lives in
   the repo, add its `evidence/` folder too, because the implementer saves evidence in the worktree. When it
   lives outside, the implementer writes evidence straight into the shared spec folder: give its absolute
   `evidence/` path in the prompt and the dispatch row, pass `scope-check.mjs` only the repo paths, and delete
   what a rejected attempt wrote there. Create the worktree, and give the implementer its prompt.
2. On DONE, run the `verifier` at the candidate head, and the `reviewer` for a code review when the user asked
   for one.
3. Run the gate: the repo's test suite in the worktree, `check-spec.mjs` on the spec folder, and
   `node scripts/scope-check.mjs <worktree> <base> <allowed paths>`, which checks that the head is a new commit
   on the base and that every changed path is allowed. Then read the diff yourself: behavior first, and any test
   edit that weakens a check. Where users see the change, look at the live screens. Rule on spec compliance
   first, then on quality.
4. Before a phase is accepted, one fix round is one consolidated ruling, sent to the same implementer with the
   [Fix round](prompts.md#fix-round) prompt, its fixes as new commits, and a recheck at the new head. After two
   fix rounds, stop and give the user the open findings, the evidence and three choices: simplify, split the
   phase, or amend the spec.
5. A change that replaces the design is not a round: stop the affected executors, send the document back to In
   review, and mark the superseded rules in the handoff.
6. On acceptance, fast-forward or cherry-pick the commits onto the working branch under the user's approval for
   per-phase commits, update the Status lines and evidence as the spec skill says, fill the dispatch row, close
   the agents and worktrees, and report to the user: what changed, the numbers, the deviations, and what comes
   next. Commit your own spec edits separately from the phase's commits.

- **Verifier first:** when the work builds a tool or needs a verifier, the first phase is "Verifier and
  baselines": the verifier shown failing on a sample with a known problem, and the baselines recorded.
- **Lite:** one implementer and one verifier, and the verifier also writes the final review.
- **No spec:** one implement dispatch whose prompt is the request, the allowed paths and the proof command, then
  the gate. The implementer writes the proof for the pull request.

## 6. Final review

After the last phase, the `reviewer` for Standard (or for Lite when a config fact marks `verifier` as a small
model), or the `verifier` for Lite, runs the final review in the spec skill's
[review.md](../spec/review.md#final-review) over the full diff from the base to the head in each repo. You write
each gap as a task in the spec's last Review fixes phase, in Lite too, and run those tasks as a new phase with
the Implement prompt; a gap in a `final-*` review is never a fix round. A clean review becomes
`## Verification review`. Then the `implementer` drafts the pull request text, and you show it to the user
before anyone opens or edits a pull request.

## 7. Rulings

- A ruling that adds, drops or rewrites a requirement, changes what users see, or narrows a Check goes to the
  user: the document goes back to In review.
- Record any other ruling with the standing go-ahead that covers it, as Delegated; never write "Decided by" the
  user for your own call. Without a go-ahead that covers it, the user decides.

## 8. Lessons

Fix a recurring failure at the strongest level that works: a script check, then a template, then a sentence
here. A lesson about one project goes in that repo's handoff gotchas. Change a role's model only for a recorded
failure, and when you do, retest the lessons tied to the old model.

## Never

- Push, or open or edit a pull request, without asking the user.
- Add attribution lines to commits.
- Commit to the working branch without the user's approval; their standing approval of per-phase commits counts.
- Do an executor's work yourself because a role is unbound.
- Close a pane or agent this run didn't create.
- Run the reviewer on the same model as yours.
