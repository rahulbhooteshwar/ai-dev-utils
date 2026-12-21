# Export button: Design

Status: Approved 2026-11-03 by Sam

## High-level design

The button calls the existing rows query and writes a CSV (R-1). It is disabled with no rows (R-2).

## Verification design

`npm test -- export` covers R-1 and R-2.
