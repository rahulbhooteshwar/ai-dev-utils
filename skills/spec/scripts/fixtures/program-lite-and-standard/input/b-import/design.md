# Export button: Design

Status: Approved 2026-11-06 by Sam

## Introduction

### How it works today

The report page renders rows from `useRows` (`src/report/Report.tsx:40`).

## High-level design

The button reuses that query and writes a CSV (R-1). It is disabled with no rows (R-2).

## Verification design

`npm test -- export` covers R-1 and R-2.
