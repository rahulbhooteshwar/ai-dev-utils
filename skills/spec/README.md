---
description: >-
  Explains the spec process for people: when to write a spec, the documents, how requirements trace to
  evidence, and working with the agent. Read when answering questions about how specs work.
---

# Spec-driven development

An agent can write a thousand lines in minutes. The expensive mistakes are not typos: they are building the
wrong thing, building it in a shape that fights the codebase, or calling it done without proof. Spec-driven
development moves those decisions in front of the code, where they are cheap to change, and makes every "done"
point at evidence a reviewer can rerun.

This README explains the process for people. The agent follows [SKILL.md](SKILL.md), which holds the same
process as instructions.

## Pick a level

Not every change needs the whole process. The agent picks a level, says which one and why, and you can change
it.

| Level | What you get | Use it for |
|---|---|---|
| No spec | The change, with its proof (the command and its output) in the pull request | A change the size of one task, about 200 to 300 lines plus tests |
| Lite | One `spec.md` with requirements, a short approach and tasks, and one approval | Up to about three tasks in one pull request |
| Standard | Requirements, a design doc and tasks, each approved in turn | Anything larger, or any change with one of the risks below |

Any of these makes it Standard, whatever its size:

- a schema, API contract, deploy or auth change;
- a change users see that needs sign-off;
- a new module or dependency, or a swap of library or service;
- a data migration;
- a bug that has come back;
- code outside the diff that depends on what changes;
- per-item state, such as a session or a pane, that several views read or write;
- an open question that changes the shape of the work;
- you ask for a design doc or a PRD.

When one of these turns up during the work, the agent moves to the level it needs and tells you why. It never
moves a spec down a level without you. A Lite spec moves to Standard in one step, keeping every ID, task and
piece of evidence.

## The process at a glance

A Standard spec is three documents. You approve each one before the agent writes the next, and no code changes
until the task list is approved. A Lite spec follows the same steps in one `spec.md`, with one approval.

```mermaid
---
config:
  look: neo
---
flowchart TD
    subgraph start ["1. Research"]
        direction LR
        ask["You describe the work"] --> research["Agent researches code and data"] --> questions["Agent asks the questions<br/>that change the shape"]
    end
    subgraph reqs ["2. Requirements"]
        direction LR
        req["requirements.md<br/>or bugfix.md"] --> gate1(["You approve?<br/>If not, the agent revises"])
    end
    subgraph des ["3. Design"]
        direction LR
        design["design.md"] --> gate2(["You approve?<br/>If not, the agent revises"])
    end
    subgraph plan ["4. Tasks"]
        direction LR
        tasks["tasks.md"] --> gate3(["You approve?<br/>If not, the agent revises"])
    end
    subgraph buildrow ["5. Build"]
        direction LR
        build["Agent builds each task<br/>and saves its evidence"] --> review(["Independent final review<br/>If flagged, the agent fixes"])
        review -->|pass| done["Spec Done"]
    end
    start --> reqs
    reqs -->|approved| des
    des -->|approved| plan
    plan -->|approved| buildrow

    classDef human fill:#d2e3fc,stroke:#4285f4,color:#202124
    classDef agent fill:#e8eaed,stroke:#80868b,color:#202124
    classDef doc fill:#d4f1dc,stroke:#34a853,color:#202124
    classDef gate fill:#fde7c2,stroke:#e8a33d,color:#202124
    classDef stage fill:#ffffff,stroke:#dadce0,color:#202124
    class ask human
    class research,questions,build agent
    class req,design,tasks,done doc
    class gate1,gate2,gate3,review gate
    class start,reqs,des,plan,buildrow stage
```

Each approval is one message from you, for one named document, and the agent lists what is most worth your
check. Whenever a requirement is unclear, at any stage, the agent asks you rather than picking a reading. A
change after approval to a requirement, to what users see, or to what a check covers comes back to you; smaller
fixes are marked Delegated, and the final review lists them for you to confirm.

## Where to read more

| To learn | Read |
|---|---|
| Spec types (feature, design first, bugfix, document) and how a level is picked | [SKILL.md, Pick the level and type](SKILL.md#pick-the-level-and-type) |
| What each document holds | [templates.md](templates.md) |
| How requirements, the design doc and tasks are written | [SKILL.md, Workflow](SKILL.md#workflow), [Writing the design doc](SKILL.md#writing-the-design-doc) and [Writing tasks](SKILL.md#writing-tasks) |
| How a Check and its evidence work, and the final review | [SKILL.md, Verification](SKILL.md#verification) |
| Independent reviews and how findings are answered | [review.md](review.md) |
| Checks through the running app | the repo's `docs/verification` guide; create it from repo conventions if absent |
| Where specs live | [SKILL.md, Where specs live](SKILL.md#where-specs-live) |
| Several specs, or work across several chats | [programs.md](programs.md) |
| The PRD to share in Google Docs | [prd.md](prd.md) |
| What the checker enforces | `node scripts/check-spec.mjs --rules` |

## Working with the agent

For questions about this process, ask the agent. It answers from this README and gives you one prompt to send,
without starting the work.

| You say | The agent |
|---|---|
| "Write a spec for exporting large reports" | Researches, asks its questions, writes `requirements.md`, asks you to approve |
| "Bugfix spec: the export times out above 10,000 rows" | Reproduces the bug, writes `bugfix.md` with current, expected and unchanged behavior |
| "Design-first spec, we're using a streaming writer" | Writes `design.md` first, then derives the requirements |
| "No spec, just fix the typo in the export header" | Makes the change and puts the command that proves it, with its output, in the pull request description |
| "Lite spec for renaming the status column" | Writes one `spec.md`, asks once |
| "This needs a design doc after all" | Splits `spec.md` into the three Standard documents, keeping every ID, and asks you to approve the new ones |
| "Explain how specsheet sync works" | Writes `discovery.md` only |
| "Write a PRD I can share with my manager" | Writes `prd.md` for Google Docs, before the requirements or from the approved design |
| "Approved" | Marks the document Approved and starts the next one |
| "Where are we on docs/specs/report-export?" | Reads the Status lines and says what comes next |
| "Change R-2 to allow 50,000 rows" | Updates requirements, design and tasks together, and asks you to approve again |
| "Start task 1.1" | Implements it, saves the evidence, marks it Done |
| "Go with your recommended option unless you need me" | Decides small calls itself and marks them Delegated; still asks when a requirement is unclear or users would see a change |
| "This will take several chats" | Writes `handoff.md` with a thread plan, and ends each chat with a prompt for the next |
| "Get design.md reviewed before I approve it" | Gives you a prompt for a fresh chat or another model, which writes `reviews/design-r1-<reviewer>.md`; the agent answers each finding |
| "All tasks are done" | Runs the final review over the full diff, adds a Review fixes phase for any gap, marks the spec Done |
| "Set up verification for this repo" | Writes and proves `docs/verification/` from the repo's conventions and a verification guide in `docs/verification` |

## Improving the process

When an agent makes the same mistake twice, fix it where it cannot happen again: improve `check-spec.mjs` first, then templates, then prose in [SKILL.md](SKILL.md) last. Add a fixture for the new check and run `node scripts/test-check-spec.mjs`, starting from the real case that went wrong.
