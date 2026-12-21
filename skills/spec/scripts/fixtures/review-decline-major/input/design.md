# Export button: Design

Status: In review

## High-level design

The button calls the existing rows query and writes a CSV (R-1). It is disabled with no rows (R-2).

## Verification design

`npm test -- export` covers R-1 and R-2.
