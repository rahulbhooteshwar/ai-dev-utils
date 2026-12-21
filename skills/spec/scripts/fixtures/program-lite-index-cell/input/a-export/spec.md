# Export button

Status: Done

Users cannot export the report today. This adds a CSV export.

## Requirements

| ID | Requirement | Source | Check |
|---|---|---|---|
| R-1 | WHEN the user clicks Export, THE report page SHALL download a CSV of the visible rows. | Q1 | `npm test -- export` passes |
| R-2 | WHEN the report has no rows, THE Export button SHALL be disabled. | Q1 | `npm test -- export-empty` passes |

## Non-goals

- PDF export, because no one has asked for it.

## Approach

Today the report page renders rows from `useRows` (`src/report/Report.tsx:40`). The button reuses that query
and writes the rows as CSV.

## Tasks

#### 1 Add the Export button
- Implements: R-1, R-2
- Changes: `src/report/ExportButton.tsx` adds the button
- Done when: `npm test -- export` prints 2 passing
- Evidence: `evidence/1.txt`
- Status: Done
  Added the button.
  Verified with `evidence/1.txt`.

## Verification review

Reviewer: fresh agent session
Date: 2026-11-05
Result: pass

Checked:
- Each After shows its Expected value and could have come from its Command.
- Each test drives the code the way its users do.
- Each check samples everything its requirement covers.
- Delegated changes and decisions: none.
