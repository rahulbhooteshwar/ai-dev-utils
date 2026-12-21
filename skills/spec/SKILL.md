---
name: spec
description: >-
  Runs spec-driven development at the level the work needs: no spec for a one-task change, a Lite spec.md for
  a few tasks, or Standard requirements, design doc and tasks, each approved before the next, with an
  observable check for every requirement and saved evidence for every finished task. Stores specs
  under docs/specs/ in the codebase they change, or in a folder the user names, and validates them with a
  bundled checker. Use when the user
  asks for a spec, requirements, a design doc, a PRD or design doc to share in Google Docs, an architecture or
  implementation plan, a task list, or spec-driven work, when documenting how an existing system works, or
  when implementing or marking spec tasks Done. Also answers how-to questions about the spec workflow from its
  README, with one prompt to send and no work started.
---

# Spec-driven development

A Standard spec is three documents, each approved by the user before the next one is written. A Lite spec is
one `spec.md`, and small changes need no spec ([Pick the level and type](#pick-the-level-and-type)). No code
changes before `tasks.md` or `spec.md` is approved.

For how-to questions about this process, answer from [README.md](README.md) in one short paragraph, give one
prompt from its "Working with the agent" section, and name the file you answered from. Don't start the work.

| Stage | File | Holds | Approved when |
|---|---|---|---|
| Discovery (optional) | `discovery.md` | Facts the requirements depend on, each with a source; open questions | Every question that changes a requirement's shape is decided or listed as a blocker |
| Requirements | `requirements.md`, or `bugfix.md` for a bug | EARS requirements, each with a Check; non-goals | Every requirement has a Check that observes the real artifact and could fail |
| Design doc | `design.md` | How it works today, the design and its alternatives, blast radius, `## Verification design` | Every requirement is covered and has a check in Verification design |
| Tasks | `tasks.md` | Ordered tasks with Depends on, Implements, Changes, Done when, Evidence, Rollback, Status | Every requirement is implemented by a task, and every Done when that can run today has run |
| Shareable doc (optional) | `prd.md` ([guide](prd.md)) | Problem, scope, user stories and the design in plain words, for managers and teammates, imported into Google Docs | It agrees with every spec document that exists, and the user approves it |

Skeletons for every document: [templates.md](templates.md). Independent reviews and their files:
[review.md](review.md). Design guidance and red flags, with taste for UI, API, data and CLI codebases:
[architecture-taste.md](architecture-taste.md). Several specs, or tasks that need more than one agent chat:
[programs.md](programs.md). The PRD to share in Google Docs: [prd.md](prd.md).

## Pick the level and type

The level says how much process the work gets. The type says which documents a Standard spec has.

| Level | Files | Approvals | Path to Done |
|---|---|---|---|
| No spec | None. The proof (the command and its output) goes in the pull request description, or in chat when there is no pull request. | None | The change and its proof |
| Lite | One `spec.md` ([template](templates.md#specmd-lite)): Status, goal, requirements with Checks, non-goals, a short approach that cites how it works today, tasks, and `## Verification review` | One, for `spec.md` | Tasks with evidence, then the final review written into `spec.md` |
| Standard | `requirements.md` or `bugfix.md`, `design.md`, `tasks.md`, evidence, and optional `discovery.md` and `prd.md` | One per document, in order | The [Workflow](#workflow) below, with `## Verification review` in `tasks.md` |

Pick the level in this order:

1. Document type: `discovery.md` only. No level applies.
2. Part of a program: the program folder rules apply ([programs.md](programs.md)), and each child spec gets its
   own level.
3. Any of these makes it Standard, whatever its size:
   - a schema, API contract, deploy or auth change;
   - a change users see that needs sign-off;
   - a new runtime module or dependency, or a swap of library or service (it needs Behavior parity);
   - a data migration;
   - a bug that has come back;
   - consumers outside the diff (a real Blast radius);
   - per-item state (a session, a pane, a job) that several surfaces read or write (it needs State and surfaces);
   - an unresolved open question whose answer changes the design;
   - the user asks for a design doc or a PRD.
4. Otherwise size decides: no spec for a change the size of one task ([Writing tasks](#writing-tasks)), Lite
   for up to about four tasks in one pull request (including docs, rules and local lint or script updates),
   Standard above that. These numbers are starting points; a retro changes them.
5. Say which level you picked, which trigger, size or preference decided it, what files and approvals it takes,
   and what the neighboring level adds or skips (for example, Standard adds `design.md` with exact interfaces,
   blast radius and verification design for three approvals instead of Lite's one `spec.md`), then let the user
   change it. A standing preference may raise the level that size picks, never lower one that a trigger sets.
6. When a trigger from step 3 turns up during the work, move to the level it needs and tell the user why. No
   spec can go straight to Standard. Never move a spec down a level without the user.

Lite keeps requirement IDs, so it can move to Standard without renumbering, but its requirements may be plain
sentences instead of EARS. Review the requirements with the list in [Workflow](#workflow) step 4 while writing
them. Run the final review under [Verification](#verification) at the end and write it into `spec.md`; for Lite
it may be a self-check ([review.md](review.md#final-review)). Any level whose tasks span more than one chat, or
that an orchestrator runs, also writes `handoff.md` ([programs.md](programs.md)).

To move a Lite spec to Standard, split `spec.md` into `requirements.md` (or `bugfix.md`), with the requirements
in EARS, `design.md`, starting from the Approach plus the sections the trigger needs, and `tasks.md`, with the
Depends on and Rollback fields Lite left out. Keep every ID, task, evidence path and review, and delete `spec.md`
in the same step. Add a `## Changes after approval` row to each new document ("Moved from Lite to Standard
because <trigger>"), set requirements and design to In review, keep `tasks.md` at its state, and start no task
that isn't Done until the user approves them. Update the program README's index row, if there is one.

| Type | Use for | Standard order |
|---|---|---|
| Feature | New behavior, the default | `requirements.md`, `design.md`, `tasks.md` |
| Feature, design first | The architecture is already chosen, or strict non-functional limits (latency, compliance) drive the shape | `design.md`, then `requirements.md` derived from it, then `tasks.md` |
| Bugfix | Something works wrong today | `bugfix.md`, `design.md`, `tasks.md` |
| Document | Explaining how an existing system works, with no change planned | `discovery.md` only |

- Design first: once the requirements exist, update the design doc to cite their IDs, so coverage reads the
  same as in a feature spec.
- Bugfix: `bugfix.md` has three groups. `C-n` is the current, wrong behavior, and its Check reproduces it
  today. `R-n` is the expected behavior. `U-n` is behavior that must not change, which keeps the fix narrow.
  The design doc starts with the root cause; Alternatives considered is optional. The first task adds a test
  that fails for the bug's reason, and every `U-n` gets a check that passes before and after the fix. A Lite
  bugfix puts the three groups in `spec.md`.
- Document: use the design doc's Introduction, High-level design and Low-level design sections as the outline.

## Where specs live

- Before creating the spec's first file, settle where it goes: in the codebase the spec changes,
  `<repo>/docs/specs/<spec>/`, or in a folder outside the repo that the user names, `<folder>/<spec>/`. When the
  user's instructions, memory or a standing preference already name the place, use it and say where that came
  from. Otherwise ask once, as a multiple-choice question with the in-repo folder first.
- Work across repos goes in the repo that owns the outcome, or in the external folder, as a program folder
  `<program>/` with `README.md` (spec index and status), `discovery.md`, and one folder per spec.
- Before creating a spec inside a repo, run `git check-ignore` on the planned folder and `requirements.md`. If
  git ignores them, ask the user whether to keep the spec outside the repo or add a scoped exception to
  `.gitignore`.
- Saved check output goes in `<spec>/evidence/`, probes and spikes in `<spec>/research/<probe>-<date>.txt`,
  reviews in `<spec>/reviews/` ([review.md](review.md)), and an optional `retro.md` next to them.
- If the repo's rules follow an `implementation-plan.md`, treat `tasks.md` as that file.
- If the user keeps specs outside the repo, nothing committed may depend on them. A check that must keep holding
  becomes a repo test or lint rule, and code and repo docs don't cite the spec. Commit spec files in the specs
  folder's own git repo when it has one, never in the code repo.
- Don't assume the specs folder is a git repo. Spec files link to each other with relative links, except
  `prd.md`, which uses full URLs.

## Workflow

For Lite, steps 4 to 6 are one step: write `spec.md`, dry-run every Done when and put the output in the
approval request, check, approve, commit.

```
- [ ] 1. Read the target repos' rules
- [ ] 2. Research; record facts with sources
- [ ] 3. Ask the shape-changing questions; record decisions
- [ ] 4. requirements.md or bugfix.md: write, check, approve, commit
- [ ] 5. design.md: write, check, approve, commit
- [ ] 6. tasks.md: write, dry-run every Done when, check, approve, commit
- [ ] 7. Implement tasks in order, saving evidence (Status: Implementing, then Verifying)
- [ ] 8. Final review, then tasks.md Status: Done
- [ ] prd.md when asked: after step 3 for buy-in, or after step 5 to share the design
```

1. Read the agent instructions in every repo the spec touches (`AGENTS.md`, `CLAUDE.md`, rules and skills
   folders such as `.cursor/rules/`). Their constraints (allowed scripts, codegen, state management, review
   flow) become `N-n` requirements.
2. Research before writing. Code facts cite `repo/path:line`, opened before they are cited. Data facts come from
   read-only queries through a postgres MCP or a read-only SQL client with the environment and date. A
   claim that decides the design gets a quick check (a query, a grep, a `node -e` snippet), never an assumption.
   For a bug, reproduce it first and trace it to its root cause; the requirements target the cause, not the
   symptom.
   - A count that sizes or scopes the work (call sites, files, endpoints, rows) comes from a saved script that
     parses the code or resolves imports, relative ones included, not from a text search alone. Record the
     commit and the installed versions or configuration it ran against, so a Done when can rerun it.
   - For a move from one library, component, API or service to another, run both and observe how they behave
     ([Swapped by signature](architecture-taste.md#swapped-by-signature)).
   - For a change users see (a screen, an API response, a command's output), look at how sibling apps or
     services solve it, and cite them.
   - Give a research subagent its own copy of its inputs, and leave that copy alone while it runs.
3. Ask the questions as multiple choice (with the agent's question tool when it has one), the recommendation
   first and labeled "(Recommended)". Move answers to a Decided table (`Decided <date> by <name>`) and update
   what they affect. Besides the questions that change a requirement's shape, ask these before writing
   requirements:
   - how the work ships: one pull request or several, behind a flag or not, in what order;
   - which agents and tools the team uses, before requiring files for them;
   - for a change users see, where it goes, with a mockup or a probe screenshot.
4. to 6. For each document: write it, run the checker until it prints nothing, set `Status: In review`, and ask
   the user to approve that one document. Name it, and list the two or three things most worth their check:
   the riskiest assumption, any choice users will see, and any check that could pass while its requirement
   fails. Then set `Status: Approved <date> by <name>` and commit. For a Standard document, offer an
   independent review before asking, and run it where [review.md](review.md#when) requires one. Before asking
   for requirements approval, review them yourself and fix what you find:
   - two requirements that cannot both hold;
   - vague words with no threshold ("fast", "large", "user-friendly");
   - missing error, empty, permission and concurrent-use cases;
   - a requirement that restates the design instead of observable behavior.

   Before asking for tasks approval, run every Done when and Check that can run on the current tree, and put
   the output in the request. For each one that can't run yet, name what it waits for and the first task that
   makes it runnable.
7. Take tasks in order. A task starts when everything under Depends on is Done. When the first task is Done,
   set `tasks.md` (or `spec.md`) to `Status: Implementing`; when the last one is, `Status: Verifying`. To hand
   a task or a phase to another agent or a new chat, give it the spec folder, the task IDs and the handoff's
   rules in force; it reads those tasks, the requirement rows they implement and the design sections they name.
8. Run the final review under [Verification](#verification), then set `Status: Done`.

Commit on the working branch with the repo's commit convention (for example `docs(specs): <what changed>`)
after each stage and each finished task. Specs reach the default branch through the repo's normal review flow,
never by a direct commit. When an orchestrator runs the tasks, the handoff's rules in force say who commits where.

## Changing an approved document

Implementation finds facts the spec got wrong. Change the spec as you go, by one of two paths, so the user
always knows what they approved.

The document goes back to In review, and its affected tasks stop until the user approves the new text, when
the change:

- adds, drops or rewrites a requirement;
- changes what users see or callers receive: a screen, an API response, a command's output, a stored row;
- narrows a Check: a new exclusion or allow list entry, a skipped route, endpoint, state or theme, a looser
  threshold.

Any other change, such as a count, a path, an exit code or a command that still observes the same thing, may go
ahead when the user has given a standing go-ahead for the work. Record it as Delegated, not as the user's
decision; the final review lists it for the user to confirm.

Either way:

- Add a row to the document's `## Changes after approval` table ([template](templates.md#changes-after-approval))
  and keep the Status line short.
- Update every downstream document in the same commit, including other specs that depend on this one.
- A fix after the spec is Done, such as a code review finding, is a task in a last `## Phase <n>: Review fixes`,
  with evidence. A decision it reverses gets a new Decided row.

## Writing the design doc

Do these in order, because each step builds on the one before. Each fills the template section in
parentheses, and [architecture-taste.md](architecture-taste.md) says how to judge the result.

1. How it works today, every step cited; for a bug, the root cause; for a move to another library, component,
   API or service, Behavior parity from probes that run both (Introduction, Behavior parity).
2. What the change deletes or retires, before what it adds, with every importer or caller (What this removes).
3. Two or three real call sites before any types, then the interfaces derived from them; for a change users
   see, a mockup or probe screenshot and the sibling app or service it follows (Usage, the Design row).
4. At least two structurally different shapes, each with its public interface and what it hides
   (Alternatives considered).
5. Every shape screened against the red flags; pick the one with the smallest interface for the most hidden
   complexity that passes, and say why (Key decisions, Design review).
6. The interfaces, shared state and one sub-section per component (Low-level design).
7. What could break outside the diff, such as consumers of a changed column, API field, file format, flag or
   default, in this repo and others, and the one fact the change is safe because of, proven by a script or test
   that runs the real code or marked unproven (Blast radius).
8. Every requirement mapped to a check with the same scope, and the repo test or lint rule that keeps each
   lasting requirement true (Verification design, Guards).

Add a diagram only when it shows something a paragraph can't, following [Diagrams](templates.md#diagrams).

## Writing tasks

- Order: interfaces and shared state first, then component logic with its tests, then end-to-end verification.
- One reviewable change per task, about 200 to 300 non-test lines, with the basis for the estimate ("the size
  of `bulk-update-modal.tsx`").
- In a bugfix spec, the failing test's output is the first task's Before evidence, and it must fail for the
  bug's reason. When a failing test is impractical (production-only state), use the closest executable check
  and say why.
- A task that changes a user-facing feature also updates its file in `docs/verification/features/`, and its
  Done when drives the feature the way users do: in the running app for a UI, with a real request for an API,
  by running the command for a CLI. Compare with a baseline when the change should look the same.
- A Done when uses only commands the repo's rules allow. Each search covers what its requirement means (code,
  not tests, fixtures, assets, generated files or URLs) with word boundaries around names. Exit codes come from
  the tool's docs or a run.
- A test calls the code the way its users do and asserts a literal expected value. It types into an input one
  key at a time, presses every key a keyboard requirement names, sends real requests with real headers, and
  compiles a typed caller for a typed interface. If it would still pass when every function it imports
  returned `undefined`, it checks nothing: rewrite the assertion or drop the test.
- Code, tests and repo docs never cite spec IDs (Qn, R-n, D-n, task numbers, spec names). They state the
  constraint itself; commit messages may name the task.
- Commits and pull requests follow the order that proves the work: the failing check before the fix, the
  deletion before the reshape, the baseline before the change.
- When a Done when lists more than about three conditions that can each run on their own, make them named cases
  of the Verification design script, and keep in the task the command, its expected output and what the cases
  cover.

## Rules

- EARS, for Standard requirements: `WHEN <trigger>, THE <system> SHALL <response>`, `WHILE <state>, ...`,
  `IF <unwanted condition>, THEN THE <system> SHALL ...`, or `THE <system> SHALL ...`.
- Evidence rule: every fact cites `repo/path:line`, a query with environment and date, a PR, or
  `Decided <date> by <name>` (`Delegated <date>` when the agent chose under the user's go-ahead). A fact without
  a source becomes an open question `Qn`, and every requirement or task that depends on it carries `[Qn]`. An
  estimate states its basis.
- Ask when it's unclear. When a requirement, a fact or the user's intent can be read two ways that lead to
  different work, ask the user a multiple-choice question with your recommendation first, at any stage,
  implementation included. A standing go-ahead covers small calls, never what a requirement means or what users
  will see.
- Approval comes from the user, for the named document. An answer to a question approves the decision, not your
  wording of it, and "go ahead and write" approves nothing.
- Keep specs small. A requirement earns its place only if its Check could fail; merge or drop the rest.
- No secrets, tokens, passwords or `.env` values in specs or evidence. A Check that looks for leftover secrets
  prints only file paths, line numbers or counts (for example `rg -c` or a redacting script; `rg -l` and `rg -c`
  print nothing and exit 1 when nothing matches), never the matching line or value.

## Writing

Write for an engineer who reads the spec once.

- Use short, everyday words and the real symbol, file, table and command names. Call each thing by one name
  throughout.
- Write whole sentences with their articles and verbs, in the active voice. No arrow chains, symbol-speak or
  invented abbreviations and codenames.
- When a sentence chains three or more items that each carry their own clause, path or reason, use bullets or a
  table. A short list of plain nouns stays inline.
- Keep at most one brief parenthetical per sentence, and never nest parentheses. Pull rationales, caveats and
  notes (`Basis:`, `Note:`) out into labeled follow-up sentences or sub-bullets instead of hiding them in
  parentheses.
- Keep each requirement row on one line. Separate its `SHALL` clauses, labeled notes and numbered Check steps
  with `<br>`, and give each step's expected result right after its command. Move reference lists such as
  indexes, fields or routes into a sub-table under the section.
- Don't use all caps for emphasis. All caps is for EARS keywords and literal tokens such as `APPROVE`.
- Say what something does, or give the number. Cut filler ("in order to", "it is important to note"), stacked
  hedges, and words like crucial, robust, seamless and leverage.
- No em or en dashes. Colons only before a list or an example. Sentence-case headings. No emojis.

## Verification

- A Check observes the real artifact (a command's output, an API response, a deploy log, a test run), never a
  document that describes it. Its expected value comes from the source of truth, never from the tool under test.
- Verification design gives each check one of three forms:
  - a rerunnable script or test command;
  - for a check that needs the running app (a UI flow, an API call, a row written), a feature file in the repo's
    `docs/verification/`. If the repo has no guide, create it first from repo conventions;
  - for what neither can reach (a live deploy), how it is observed.
- When the change builds a tool, build its verifier first and show it failing, for example on a sample with a
  known problem.
- A Check covers everything its requirement covers. If it samples less (some routes, one theme, menus closed,
  one role of three), the requirement says so, or the Check is not enough. A check on something users see
  observes what they see, not an attribute that stands in for it.
- A check reports how many items it examined, and fails when that is zero.
- An allow or exclude list in a gating check is part of the requirement, so list its entries there. Adding an
  entry narrows the Check.
- A check that compares with a baseline (pixels, layout, a response snapshot) accepts anything that looks the
  same, so review every pick a design maps by value (nearest value, similar name), or add a check on its
  meaning ([Matched by value](architecture-taste.md#matched-by-value)).
  When a check fails on a codemod's or script's output, search all of its output for the same mistake.
- Behavior you see while checking that a user would call a bug, and that no requirement covers, goes to the user
  as a question, not into a gotchas list.
- Each task's Done when gives a command and its expected output. Run it before and after the change, and save
  `evidence/<task-id>.txt` with `## Command`, `## Expected`, `## Before` and `## After`. Before may read
  `n/a: <reason>` when nothing existed yet. Paste output as printed, never retyped, and copy any file the
  evidence relies on into `evidence/<task-id>/`. When a later task or fix changes a Done task's files, rerun its
  Done when and replace its After.
- When a task is Done, add two lines under its Status: what changed, and how it was verified.

Final review, when every task is Done and `tasks.md` or `spec.md` says Verifying. When the work spans several
chats, it is its own step before the pull request.

1. Hand the reviewer the spec folder, the full diff from the base to the head in each repo, the branch and
   commits, and how to run the checks: a different model if you can start one, otherwise a fresh agent session,
   otherwise the user. A Lite spec may run it as a self-check instead. They write
   `reviews/final-r<k>-<reviewer>.md` with the lens and format in [review.md](review.md#final-review): each After
   against its Expected and Command, tests that drive the code the way users do, checks that sample everything
   their requirement covers, and the code against the design. They also list every Delegated change and
   decision for the user to confirm.
2. Answer each finding in the review file's Answer column ([review.md](review.md#answering-findings)). Gaps
   become tasks in a last `## Phase <n>: Review fixes`, and the spec goes back to Implementing. Review again at
   the new head. After two flagged rounds, stop and ask the user.
3. When a review comes back clean, add `## Verification review` naming it ([templates.md](templates.md#tasksmd)),
   then set `Status: Done`.

## Checker

```bash
node <this skill's folder>/scripts/check-spec.mjs <spec-dir>
```

It prints nothing and exits 0 when the spec is valid. `check-spec.mjs --rules` lists every rule it enforces,
including the review file rules in [review.md](review.md#what-the-checker-enforces).

It reads the level from the files: `spec.md` is Lite, any Standard document is Standard. It checks only the
documents that exist, except that `tasks.md` needs the requirements. Run it on the spec
folder, and on the program folder when there is one, before every review request and every commit.

## Never

- Code changes before `tasks.md` or `spec.md` is approved.
- Writes to any database during research.
- Marking a task Done without its evidence file.
- Setting Approved on text the user hasn't seen.
- Commits straight to the default branch.

## Improving this skill

This skill is installed standalone at `~/.agents/skills/spec`. When the user corrects the same mistake twice, or asks for a retro, write `retro.md` in the spec folder: one row per recurring failure, with its evidence, its fix level and the proposed change, from the review files' findings, the Changes after approval rows and the handoff's gotchas. Fix each failure at the strongest level that works: improve `check-spec.mjs` first, then templates, then prose in this file last, because nothing fails when an agent skips prose. Add a fixture for the new check and run `node scripts/test-check-spec.mjs` to show it fails on the real past mistake before the fix. A rule that applies to one codebase goes in that codebase's own agent instructions instead, where step 1 picks it up.
