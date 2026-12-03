# Slide outline — Đạt's part (plan §10)

## Slide 1: Matrix + linked reading (demo step 4)

- Title: "Reading one pair exactly, in context"
- Screenshot: Matrix, residual, window ending 2022-07-27, TCB–MBB selected.
- Bullets:
  - Shared diverging scale [−0.8, 0, 0.8]; nulls striped, never zero.
  - TCB–MBB residual = 0.642; pair panel shows raw/residual/difference and edge status.
  - Same selection highlights Network, Ranking, Timeline; sparkline jumps across 88 windows.
- Live demo (≈90 s): open Matrix → select TCB–MBB → show pair panel → switch Network/Ranking → jump window.

## Slide 2: Verification + evaluation

- Title: "Numbers checked, limits stated"
- Bullets:
  - 27 data checks, 12 layout/order checks, 10 Analysis checks; Python verify passes.
  - Browser vs centrality max PR diff 5e-6 over 2376 cells.
  - Tiers, not noisy ordinal ranks; balanced 15-bank panel separates sample composition.
  - Known limits: proxy co-movement only; wording pass and human evaluation pending.
- Figure: before/after or self-check summary table from `report/S6_evaluation.md`.

## Demo constraints

- Use 1366×768 or 1920×1080; no horizontal scroll.
- End with the limitation banner, not "the tool is beautiful".