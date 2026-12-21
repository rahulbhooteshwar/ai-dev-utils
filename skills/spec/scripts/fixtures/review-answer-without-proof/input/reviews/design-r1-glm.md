# Review: design, round 1

Reviewer: glm
Date: 2026-11-04
Reviewed: design.md; product: example-ui@4f3e2d1

## Findings

| ID | Severity | Where | Finding | Answer |
|---|---|---|---|---|
| F-1 | blocker | `design.md:9` | The CSV writer loads every row into memory. Evidence: `src/report/rows.ts:12` reads all rows. Fix: Stream the rows. | FIX |
| F-2 | minor | `design.md:7` | "visible rows" is not defined. Evidence: none. Fix: Define it. |  |

Verdict: REWORK
