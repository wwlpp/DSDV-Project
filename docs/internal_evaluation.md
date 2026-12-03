# Internal evaluation log (plan §9.4)

Date: 2026-12-03. Evaluator: automated regression + heuristic self-check by Đạt's agent.
Human participants: pending. Do not report these as human task results.

## Tasks

| Task | Prompt | Success criterion | Automated proxy | Human result |
|---|---|---|---|---|
| T1 | Window ending 2022-07-27, Residual: TCB–MBB value and edge status? | ±0.01, correct yes/no, ≤60 s | Matrix pair panel + data test V-10 | pending |
| T2 | Find raw-only jump window. | 2025-04-18 ±1 window, ≤60 s | Timeline annotation + V-04 | pending |
| T3 | Select a Core bank in latest window, find it in Network/Matrix, name 2 strongest residual partners. | all 3 steps, ≤90 s | Q1 click + shared state probe | pending |

## Heuristic findings

See `report/S6_evaluation.md` §3–4. Severity ≥3 items must be fixed before freeze:

- Wording outside banner in `js/network.js` / `report/S1_S2_skeleton.md`: fixed in this branch
  with Đạt's approval (wording only, no network logic change).

## Fixes applied in P3B

| Finding | Fix | Commit |
|---|---|---|
| Bundle stale, optional data unavailable | Regenerated `js/data_bundle.js`; `--check` OK | pending |
| Matrix order fixed, no D8 selector | Added group/PageRank/cluster/name + Play lock + boundaries | pending |
| Analysis tab missing | Added Q1/Q3/Q4 + probe | pending |
| No in-browser selfCheck | Added `DSDV.data.selfCheck()` / `DSDV.selfCheck()` | pending |
| Wording outside banner | Reworded Network legend + S1/S2 skeleton; audit now banner-only | pending |