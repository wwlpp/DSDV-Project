# S6 — Interface verification and evaluation (draft)

Status: P3B draft, 2026-12-03. Covers Đạt's views (Matrix/Ranking/Timeline/Analysis/Layout).
Network evaluation is owned by Tín. Human task sessions T1–T3 are still pending;
the results below are automated regression + heuristic self-evaluation.

## 1. Encoding and interaction summary

See `report/S4_design.md` §5 for the encoding table. Implemented interactions:

- Global: mode, window slider, threshold slider, residual match toggle, Play/Pause, Esc clears selection.
- Ranking: ownership filter, click/Enter selects bank, tooltip numeric rank, null rows last.
- Timeline: click/drag window, tooltip, jump buttons, selected-bank average line.
- Matrix: order selector (group/PageRank/cluster/name), hover pair tooltip, cell click → pair panel,
  label click → bank, sparkline click → window, boundary lines for group/cluster cuts.
- Analysis: Q1 cell click → window + bank; Q3 click → window; Q4 follows current mode/window.
- Network (Tín): drag/zoom, node/edge selection, PNG export; shared selection with the other views.

## 2. Automated verification (2026-12-03, branch dat/analysis)

| Check | Command | Result |
|---|---|---|
| Data/regression | `python src/test_data.py` | 27/27 PASS |
| Layout + ordering | `python src/test_layout.py` | 12/12 PASS |
| Analysis + linking | `python src/test_analysis.py` | 10/10 PASS |
| Bundle | `python src/make_bundle.py --check` | OK, 5 sources |
| Independent Python | `python src/verify.py` | ALL CHECKS PASSED |
| file:// boot | headless Chrome `file://` | 88 windows · 19 banks, Analysis present |

Key numeric agreement:

- V-SC centrality: 2376 cells (88 windows × 9 thresholds × 3 variants),
  max |PR diff| = 5.000e-06, max |strength diff| = 5.329e-15.
- V-SC averages: max |browser pair mean − summary.csv| = 5.00e-05.
- Last window raw 0.4365 / residual 0.2026; residual matched threshold 0.225 at 0.50.
- Residual peak 0.3049 at window ending 2022-07-27; balanced panel 0.2931.
- Raw-only jump 2025-03-20 → 2025-04-18: raw 0.3806 → 0.5197, residual 0.0902 → 0.1073.

## 3. Heuristic self-evaluation (Nielsen-style 0–4 severity)

| # | Heuristic | Finding | Severity | Action |
|---|---|---|---|---|
| 1 | Visibility of system status | Data source, active banks, edges, matched threshold and floor badge are visible. | 0 | Keep |
| 2 | Match between system and real world | Labels use "window ending …"; tiers explained in About. | 0 | Keep |
| 3 | User control and freedom | Esc clears selection; order selector reversible; Play can be paused. | 0 | Keep |
| 4 | Consistency and standards | Shared palette/tooltip via `js/ui.js`; selection border only. | 0 | Keep |
| 5 | Error prevention | Nulls striped/N/A; residual floor prevents negative weights. | 0 | Keep |
| 6 | Recognition rather than recall | Legend, pair counts, tier labels, source badge visible. | 0 | Keep |
| 7 | Flexibility and efficiency | Jump buttons, sparkline click, Q1 click, keyboard selection in Ranking/Network. | 1 | Add more keyboard shortcuts only if time |
| 8 | Aesthetic and minimalist design | Tabs keep dense views separate; timeline/ranking stay visible. | 0 | Keep |
| 9 | Help users recognize/recover errors | Load failure shows status; empty network message suggests lowering threshold. | 1 | Could add retry button |
| 10 | Help and documentation | About tab + schema + self-check log. | 0 | Keep |

## 4. Known issues / pending fixes

1. **Wording outside banner — fixed in this branch.** With Đạt's approval, the Network legend
   and S1/S2 skeleton were reworded so the banner is the only place the forbidden terms appear.
   Logic in `js/network.js` was not changed.
2. **Human evaluation pending (severity 2).** T1–T3 need non-author participants and timing.
   Automated probes cover correctness/linking but not usability timing.
3. **Web snapshot pending (severity 2).** `docs/web_snapshot.json` is added by open PR#15;
   until merged, `verify.py` skips the web-vs-Python snapshot section.
4. **README missing on main (severity 2).** PR#13 removed it; a professional README should be
   restored before submission.

## 5. Three largest changes after evaluation

1. Regenerated the stale bundle so `cluster_order.json` and `sensitivity.json` are available
   to the UI in both `file://` and HTTP modes.
2. Added D8 matrix ordering with Play lock and boundary lines, plus regression checks.
3. Added the Analysis tab (Q1/Q3/Q4) and `selfCheck()`, with a dedicated headless probe.

## 6. Reproduce

```bash
python src/test_data.py
python src/test_layout.py
python src/test_analysis.py
python src/make_bundle.py --check
python src/verify.py
```

For screenshots, use headless Chrome at 1366×768 / 1280×720 / 1920×1080.
Existing P3A figures are in `report/figures/p3a_*.png`; P3B figures should be added
after the wording pass and human evaluation.