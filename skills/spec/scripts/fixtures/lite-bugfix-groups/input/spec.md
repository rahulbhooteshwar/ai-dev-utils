# Export crash

Status: Draft

Export crashes on an empty report.

## Current behavior

| ID | Behavior | Source | Check |
|---|---|---|---|
| C-1 | WHEN the report is empty, THEN Export throws. | ticket | `npm test -- export-empty` fails with TypeError |

## Expected behavior

| ID | Requirement | Source | Check |
|---|---|---|---|
| R-1 | WHEN the report is empty, THE Export button SHALL be disabled. | ticket | `npm test -- export-empty` passes |

## Tasks

#### 1 Disable Export on an empty report
- Implements: C-1, R-1
- Changes: `src/report/ExportButton.tsx`
- Done when: `npm test -- export-empty` passes
- Evidence: `evidence/1.txt`
- Status: Pending
