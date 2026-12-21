# Export button: Tasks

Status: Done

A task starts when every task under Depends on is Done. One change per task. Repo specifics: npm only.

## Phase 1: Export

#### 1.1 Task 1.1
- Depends on: none
- Implements: R-1
- Changes: `src/report/ExportButton.tsx`
- Done when: `npm test -- export` prints 2 passing
- Evidence: `evidence/1.1.txt`
- Rollback: revert the commit
- Status: Done
  Changed it.
  Verified with `evidence/1.1.txt`.

#### 1.2 Task 1.2
- Depends on: 1.1
- Implements: R-2
- Changes: `src/report/ExportButton.tsx`
- Done when: `npm test -- export` prints 2 passing
- Evidence: `evidence/1.2.txt`
- Rollback: revert the commit
- Status: Done
  Changed it.
  Verified with `evidence/1.2.txt`.

## Phase 2: Review fixes

#### 2.1 Task 2.1
- Depends on: 1.2
- Implements: R-2
- Changes: `src/report/ExportButton.tsx`
- Done when: `npm test -- export` prints 2 passing
- Evidence: `evidence/2.1.txt`
- Rollback: revert the commit
- Status: Done
  Changed it.
  Verified with `evidence/2.1.txt`.

## Verification review

Reviewer: fresh agent session
Date: 2026-11-05
Result: pass
Review: `reviews/final-r2-codex.md`

Checked:
- Each After shows its Expected value and could have come from its Command.
- Each test drives the code the way its users do.
- Each check samples everything its requirement covers.
- Delegated changes and decisions: none.
