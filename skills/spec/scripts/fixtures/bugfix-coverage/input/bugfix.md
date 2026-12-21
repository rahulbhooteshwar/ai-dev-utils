# Export crash: Bugfix

Status: In review

Export crashes on an empty report.

## Current behavior

| ID | Behavior | Source | Check |
|---|---|---|---|
| C-1 | WHEN the report is empty, THEN Export throws. | ticket | |

## Expected behavior

| ID | Requirement | Source | Check |
|---|---|---|---|
| R-1 | WHEN the report is empty, THE Export button SHALL be disabled. | ticket | `npm test -- export-empty` passes |
