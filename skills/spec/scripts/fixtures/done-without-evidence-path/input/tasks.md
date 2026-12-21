# Export button: Tasks

Status: Implementing

A task starts when every task under Depends on is Done. One change per task. Repo specifics: npm only.

## Phase 1: Export

#### 1.1 Add the Export button
- Depends on: none
- Implements: R-1
- Changes: `src/report/ExportButton.tsx`
- Done when: `npm test -- export` prints 2 passing
- Evidence: saved with the test run
- Rollback: revert the commit
- Status: Done
  Added it.
  Verified with `evidence/1.1.txt`.

#### 1.2 Disable Export with no rows
- Depends on: 1.1
- Implements: R-2
- Changes: `src/report/ExportButton.tsx`
- Done when: `npm test -- export` prints 2 passing
- Evidence: `evidence/1.2.txt`
- Rollback: revert the commit
- Status: Pending
