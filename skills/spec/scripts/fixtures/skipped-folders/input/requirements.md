# Export button: Requirements

Status: Approved 2026-11-02 by Sam

Users cannot export the report today. This adds a CSV export.

## Functional

| ID | Requirement | Source | Check |
|---|---|---|---|
| R-1 | WHEN the user clicks Export, THE report page SHALL download a CSV of the visible rows. | Q1 | `npm test -- export` passes |
| R-2 | WHEN the report has no rows, THE Export button SHALL be disabled. | Q1 | `npm test -- export-empty` passes |
