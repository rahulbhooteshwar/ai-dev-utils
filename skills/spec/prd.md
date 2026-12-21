---
description: >-
  The shareable PRD and design doc for managers and teammates, imported into Google Docs: when to write it,
  how to write for its readers, how it survives the import, and its template. Read when the user asks for a
  PRD, a design doc to share, or a Google Doc for other teams.
---

# The shareable doc

Contents: [When to write it](#when-to-write-it), [Write for the reader](#write-for-the-reader),
[Survive the import](#survive-the-import), [Template](#template).

## When to write it

Write `prd.md` ([template](#template)) when the user asks for a PRD, a design doc to share, or a
Google Doc for managers or other teams. It fits any spec type and has its own approval.

- Before the build, for buy-in: write it after research and the shape-changing questions (steps 2 and 3),
  before `requirements.md`. Record the facts it relies on in `discovery.md` with their sources first. Once it
  is approved, its scope, stories and decisions are inputs that the requirements and design must agree with.
- After the design: write it from the approved `requirements.md` and `design.md`, and add nothing they don't
  say.
- Either way, a later change to the scope, stories or decisions updates `prd.md` in the same commit and moves
  it back to In review.

## Write for the reader

Write for a manager, or a teammate outside the build, who reads it once in Google Docs:

- Write the Summary last. A reader decides from it in one minute: the problem, the proposal, the scope, the
  effort, and what you need from them.
- Everything above Design details reads without an engineering background. Real table, API and page names go
  in Design details. File paths, line numbers, requirement IDs, EARS wording and verification tables stay in
  the spec.
- Every number has its date or basis: data with its environment and date, an estimate with what it was sized
  from.
- Success measures are observable. When `requirements.md` exists, take them from its user-visible Checks.
  When `tasks.md` exists, the Plan follows its phases.
- Each key decision names what it rejected. Each risk has an owner, and each open question has a decider and a
  date.
- The [Writing](SKILL.md#writing) rules apply.

## Survive the import

- No Mermaid, because Google Docs shows it as code. Use a text diagram in a code block, an exported image, or
  a Lucid link.
- Every link is a full URL, because relative links and local images break in Google Docs. Leave out a contents
  list and in-page anchors; Docs builds its own table of contents.
- To share it, the user uploads `prd.md` to Google Drive and opens it with Google Docs, or pastes it into a doc
  with Markdown enabled, then inserts a table of contents.

## Template

Everything above Design details reads without an engineering background, so a manager can stop there. The
checker's `prd-import` rule fails on Mermaid and on links that aren't full URLs.

````markdown
# <Feature> (Phase <n>): PRD and design

Status: Draft

| | |
|---|---|
| Owner | <name> |
| Approvers | <who signs off, and by when> |
| Reviewers | <names or teams> |
| Repos | <the repos the work touches> |
| Links | <Jira epic, Figma and the spec folder, as full URLs> |

## Summary

- **Problem:** <who is hurt today and how, with one number and its date>.
- **Proposal:** <what we will build, in one sentence>.
- **Scope:** <what this phase covers, and the biggest thing it leaves out>.
- **Effort:** <the estimate, and what it was sized from>.
- **Ask:** <the decision or approval needed from readers, and by when>.

## Problem

<Who is affected and what happens today, in their terms. The evidence: counts, tickets, incidents or time lost,
each with its date. Then why now: what it costs to wait.>

## Goals and success measures

- <An outcome for users or the business, not a feature.>

| Measure | Today | Target | How we measure |
|---|---|---|---|
| <what users or the business will see> | <number and date> | <number> | <a query, dashboard, test or observation> |

## What users get

<Numbered stories grouped by role ("As a <role>, I want <capability>, so <outcome>."), or one short paragraph
per role. Link the Figma frames.>

## Scope

**This phase:**

- <A capability, with the entities, pages or systems it covers.>

**Later phases:**

- <An item, and what it waits for.>

**Not planned:**

- <Something a reader might expect, and why it is out.>

## How it works

<The flow end to end in one paragraph a non-engineer can follow, then a text diagram, an exported image, or a
Lucid link.>

```text
<Writer>  ->  <store>  ->  <reader>
```

### Key decisions

| Decision | Chosen | Rejected | Why |
|---|---|---|---|
| <the question> | <the answer> | <each alternative> | <the reason, in plain words> |

## Risks

| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| <what could go wrong> | Low, Medium or High | <who or what it hurts> | <the plan> | <name> |

## Plan

| Milestone | What ships | Repos | Estimate | Done when |
|---|---|---|---|---|
| 1. <name> | <what users or teams get> | <repos> | <size, and its basis> | <what a reviewer sees> |

Rollout: <the release order, any flag or migration, and how each step is undone.>

## Open questions

| Question | Options | Recommendation | Who decides | Needed by |
|---|---|---|---|---|
| <the question> | <each option> | <the pick, and why> | <name> | <date> |

## Design details

For engineers reviewing the build. Keep the parts that apply.

### Data model

<New and changed tables and columns, in a table, with how existing rows are migrated.>

### API

<New and changed queries, mutations or endpoints, in a code block, with the permission each needs.>

### User interface

<Pages and components, with their loading, empty and error states.>

### Integrations

<Other services, jobs and repos that read or write this data, and what changes for each.>

### Volume, speed and permissions

<The numbers the design must hold to, and how it meets them.>

### Testing

<What each level checks (unit, integration, UI), described by what comes out, not how.>

## Glossary

| Term | Meaning |
|---|---|
| <a term a manager might not know> | <one plain sentence> |
````
