# S3. Method 

## 3.1 Pipeline overview

```
prices.csv, vnindex.csv
  └─ build_dataset.py      → returns.csv, correlations_long.csv, summary.csv, network_data.json
       ├─ export_centrality.py → centrality.json     (Q1, Ranking, Network sizes)
       ├─ export_clusters.py   → cluster_order.json  (Q3, Matrix order)
       └─ sensitivity.py       → sensitivity.json + docs/sensitivity/  (Q4)
  make_bundle.py → js/data_bundle.js (file:// mode)
  verify.py      → docs/verify_log.txt (independent recomputation)
```

Every step reads from `data/raw/` or `data/processed/` and writes only to `data/processed/`
(or `docs/`). The web app does not recompute anything that the Python side has exported,
except when the threshold slider is off the 0.05 grid (section 3.5).

## 3.2 Returns and residuals

- **Daily log return:** `r_t = ln(P_t / P_{t-1})` for each bank and for the VN-Index.
- **Residual return (market removed):** inside each window, for each bank,
  `beta = cov(r_bank, r_mkt) / var(r_mkt)` (sample estimates, ddof = 1), then
  `e_t = r_bank,t − beta · r_mkt,t`. Beta is re-estimated in every window, so it can drift
  over time. A bank needs at least 30 joint observations with the index to get a residual.
- **Why both modes:** raw correlation mixes two things, the common market factor and
  bank-to-bank links. The residual mode shows what remains after the market factor is
  removed (Q2).

## 3.3 Rolling windows and coverage rule

- Window length 250 trading days (about one year), step 20 trading days (about one month).
  Window ends are counted back from the last trading day (30/09/2026), giving
  **88 windows**, ending 09/10/2019 to 30/09/2026.
- A bank is **active** in a window if it has prices on at least 80% of the window's days;
  otherwise all its values in that window are `null` (striped in the UI, never drawn as 0).
- Pearson correlation for each of the 171 bank pairs, per window, in both modes. Values are
  rounded to 3 decimals in `network_data.json`.

## 3.4 Network construction

- **Nodes:** active banks in the window. **Edges:** pairs with correlation ≥ threshold `τ`,
  weight = the correlation.
- **Default threshold:** `τ = 0.50` in raw mode. The pre-computed grid is 0.30 to 0.70,
  step 0.05 (9 values), the fixed scope agreed in the task guide.
- **Residual mode, matched density (web default).** Residual correlations are much lower
  than raw, so the same `τ` would leave the residual network almost empty (mean 1.9 edges
  at 0.50, against 79.0 raw). The matched mode instead keeps the same number of edges as the
  raw network: `τ_res` = the n-th largest residual correlation, n = raw edge count at `τ`.
  This compares *who* is connected, not *how many* links exist.
- **Floor 0.05.** If the matched value falls below 0.05, it is replaced by 0.05
  (`floor_hit = true`), so that near-zero or negative correlations never become edges.
  At `τ = 0.50` this happens in 3 of 88 windows.
- The plain residual variant (same `τ` as raw) is also exported, for the "same threshold"
  toggle and for Q4.

## 3.5 Centrality

Computed per window, threshold and variant (88 × 9 × 3 = 2,376 cases) with NetworkX:

| Measure | Definition | Used for |
|---|---|---|
| Degree | number of edges of the bank | tier rule, tooltip |
| Strength | sum of edge weights (correlations) | tooltip, Ranking |
| PageRank | weighted by correlation, damping 0.85, tol 1e-10 | node size, Ranking, Q1 |

PageRank is computed **over active banks only**, so its baseline is `1/N_active`
(1/15 = 0.067 in early windows, 1/19 = 0.053 later). Isolated active banks share the
remaining rank equally.

**Tier rule (D7).** Because neighbouring PageRank values often differ by less than the noise
between windows, banks are reported in tiers rather than exact ranks:

| Tier | Rule |
|---|---|
| Core | PageRank ≥ 1.5 × `1/N_active` |
| Periphery | PageRank ≤ 0.5 × `1/N_active` |
| Middle | otherwise |
| Isolated | degree = 0 |

The same function is used in Python (`sensitivity.py`) and in the browser (`DSDV.data.tier`).

**Off-grid thresholds.** If the slider is not on a grid value (for example 0.42), the browser
recomputes the same measures with the same rules (active banks only, damping 0.85, floor 0.05).
Browser and file agree to within 5 × 10⁻⁶ on PageRank over all 2,376 grid cases.

## 3.6 Clustering 

- Input: mean **residual** correlation per pair over the 61 windows in which all 19 banks are
  active (window ends 02/12/2021 to 30/09/2026). Residual mode is used because in raw mode almost
  every pair is high, so raw clusters mostly reflect each bank's beta to the market.
- Distance `d = 1 − ρ`; average-linkage hierarchical clustering; `k` chosen from 2 to 6 by
  silhouette.
- Stability: Adjusted Rand Index between the pooled clustering and the clustering of each single
  window with the same `k`.
- Output: a fixed bank order for the matrix (`cluster_order.json`) plus cluster labels.

## 3.7 Sensitivity analysis 

- **Threshold:** for each grid value 0.30–0.70 on the 250-day windows, mean edge count and density,
  and agreement with the default 0.50: Spearman ρ of PageRank and share of banks that keep the
  same tier.
- **Window length:** the full pipeline of 3.2–3.5 is re-run with 120, 250 and 500 trading days
  (step 20, same end dates counted back from the last day, so windows can be paired by end date).
  Compared with 250 days: Pearson correlation of the average-correlation series, PageRank Spearman
  at `τ = 0.50`, and same-tier share. Self-check: the 250-day re-run reproduces
  `network_data.json`.

## 3.8 Verification

`src/verify.py` recomputes the results from the raw prices and compares them with the exported
files and the web. It deliberately uses **different code paths** from the pipeline (OLS with
intercept via `np.polyfit` for residuals, `np.corrcoef` for correlations, a hand-written power
iteration instead of NetworkX for PageRank), so a shared bug would not pass unnoticed.

| Check | Scope | Max abs diff |
|---|---|---|
| Returns | 1,994 days × 19 banks | 5 × 10⁻⁷ |
| Correlations, raw and residual | all 88 windows × 171 pairs; 26,718 null positions identical | 5 × 10⁻⁴ (3-decimal rounding) |
| Window averages (`summary.csv`) | 176 rows | 5 × 10⁻⁵ |
| PageRank / degree / strength | 2,376 cases; floor applied in 156 `residual_matched` cases | 5 × 10⁻⁶ / 0 / < 10⁻⁵ |
| Web vs Python (`docs/web_snapshot.json`) | 6 windows × 5 slider values × 3 modes = 90 cases, floor in 11 | within tolerance |

Tolerance: absolute difference below 0.001. Current result: **all checks passed**
(`docs/verify_log.txt`). The browser runs its own check (`DSDV.selfCheck()`): max |PageRank diff|
5 × 10⁻⁶ over 2,376 cells, max |window mean − summary.csv| 5 × 10⁻⁵.

## 3.9 Method choices and limits 

- Correlation measures co-movement of prices, not exposures between banks. The network is a proxy.
- Pearson correlation on daily returns is sensitive to large single-day moves (for example April 2025).
- A single-factor market model; sector or size factors are not removed, so part of the residual
  co-movement can still be a common bank-sector factor.
- Thresholding turns a continuous measure into a yes/no edge; Q4 shows how much results move with
  this choice.
