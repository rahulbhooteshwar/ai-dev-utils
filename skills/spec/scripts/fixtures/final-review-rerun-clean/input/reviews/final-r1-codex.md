# Review: final, round 1

Reviewer: glm
Date: 2026-11-04
Reviewed: tasks.md; product: example-ui@4f3e2d1; candidate c0ffee1

## Findings

| ID | Severity | Where | Finding | Answer |
|---|---|---|---|---|
| F-3 | major | `design.md:11` | R-2 has no test for a filtered empty report. Evidence: none. Fix: Add the case. | FIX: `npm test -- export-empty` drives the real button at badc0de |

Verdict: REWORK
