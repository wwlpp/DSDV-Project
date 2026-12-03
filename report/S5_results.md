# S5. Results (draft, Lợi)

## 5.1 Q1 — Which banks sit at the center, and how does that position change over time?

**Answer.** MBB is the most persistent center: it is in the Core tier in 57% of windows (raw) and 65% (residual).
No other bank is Core in more than a third of windows. The center is not fixed: it moves from a
MBB–TCB–ACB–CTG–VPB group (2019–2021), to almost no distinct center (2022–2023), to a wider group led by
MBB and VIB (2024), and to VIB, OCB and TPB (2026). VCB and BID are never Core.

| Period (window ends) | Raw edges at 0.50 | Core banks (raw, windows Core / windows in period) | Residual matched |
|---|---|---|---|
| 2019–2020 | 9–60 | MBB 11/13, TCB 7, ACB 7, CTG 5 (2020) | MBB 13/13, TCB 7, ACB 7 |
| 2021 | 51–105 | MBB 8/13, ACB 7 | LPB 6/13, MBB 2 |
| 2022 | 91–136 | MBB 4/12, no other bank | MBB 5/12 |
| 2023 | 73–137 | MBB 4/12 | MBB 12/12 |
| 2024 | 49–68 | MBB 13/13, VIB 13/13, MSB 11, CTG 9, TPB 9 | MBB 13, VIB 11, CTG 8 |
| 2025 | 47–111 | ACB 7/12, MBB 5 | MSB 9, ACB 8, MBB 7 |
| 2026 (to Sep) | 64–111 | VIB 10/10, OCB 6, TPB 5, CTG 4, MBB 2 | VIB 10, OCB 6, ACB 5 |

How to read the change:

- **2022–2023: the network is too dense for a center.** With 91–137 of 171 pairs linked, nearly every bank
  moves with every other, PageRank becomes almost uniform, and almost no bank is Core. The sector moved as one block.
- **MBB keeps its position after the market is removed.** In 2023, MBB is Core in every residual window while
  it is Core in only 4 raw windows, so its centrality is bank-sector co-movement, not only market beta.
- **Latest window (2026-09-30).** Raw Core: CTG, MBB, VPB, TPB, VIB, OCB. Residual Core: MBB, TPB, VIB, OCB.
  CTG and VPB drop to Middle, so their raw centrality comes partly from the market factor.
- **Size is not centrality.** VCB and BID, the largest banks, are never Core at the default settings.
  Being central here means moving with many other bank stocks, not systemic importance.

## 5.2 Q2 — When does overall connectedness rise, and how much remains after removing the VN-Index?

**Answer.** Raw connectedness rose in three episodes. Two of them were almost entirely market-wide:
only about 12–14% of the raw rise appears in the residual. One was bank-specific: in the windows ending
mid-2021 to mid-2022 the residual rose by more than the raw. On average, residual connectedness is about
one third of raw (0.158 against 0.481).

| Episode (window ends) | Raw avg corr | Residual avg corr | Residual change / raw change |
|---|---|---|---|
| A. 2020-03-05 → 2020-08-25 | 0.303 → 0.488 (+0.185) | 0.124 → 0.149 (+0.025) | 14% |
| B. 2021-05-18 → 2022-06-01 | 0.427 → 0.595 (+0.168) | 0.085 → 0.297 (+0.212) | 126% |
| C. 2025-03-20 → 2025-04-18 | 0.381 → 0.520 (+0.139) | 0.090 → 0.107 (+0.017) | 12% |
| D. 2025-04-18 → 2026-07-03 | 0.520 → 0.473 (−0.047) | 0.107 → 0.218 (+0.111) | residual rises while raw falls |

- **A (windows ending 2020).** The jump starts with the window ending 2020-04-03, the first one that contains
  March 2020. Almost all of it disappears in the residual: a market-wide move.
- **B (windows ending mid-2021 to mid-2022).** The only episode where bank-specific co-movement drives the rise.
  The residual reaches its highest value, 0.305, in the window ending 2022-07-27. This is not caused by new banks
  entering the sample: on the balanced panel of 15 banks present in every window, residual rises from 0.085 to 0.276
  and peaks at 0.293. Residual then falls back to its lowest value, 0.075, in the window ending 2024-01-02.
- **C (one step, April 2025).** Raw jumps by 0.139 between two consecutive windows; the residual barely moves.
  A market-wide move (balanced panel: raw +0.142, residual +0.013).
- **D (windows ending mid-2025 to mid-2026).** A slower second bank-specific rise: residual doubles while raw falls,
  so the latest windows have the highest residual level since late 2022 (0.218 at 2026-07-03, 0.203 in the last window).

Composition note: the first 23 windows contain 15 banks and all 19 are present from the window ending 2021-12-02.
Episodes A to D hold on the balanced 15-bank panel, so they are not effects of the sample changing.

## 5.3 Q3 — Do banks form clusters (ownership group or size)?

**Answer.** Only weakly. After removing the market, the three state-controlled banks (VCB, BID, CTG) tend to move
together and apart from private banks, and clustering separates them as one group. The structure is weak and
unstable, so we report it as a tendency, not as distinct clusters. Size cannot be tested separately with this sample.

Evidence by ownership group (61 windows with all 19 banks):

| Pair type | Pairs | Raw | Residual |
|---|---|---|---|
| State–state | 3 | 0.568 | 0.219 |
| Private–private | 120 | 0.513 | 0.197 |
| State–private | 48 | 0.477 | 0.093 |

- **The clear difference is between groups.** Residual correlation across groups (0.093) is about half the level
  inside either group (≈0.2). Inside groups, state–state and private–private are similar.
- **State–state is not consistently higher.** It exceeds private–private in 62% of windows (raw) and 43% (residual),
  and rests on 3 pairs only.

Evidence from clustering (average linkage on mean residual correlation, k chosen by silhouette):

- k = 3: {VCB, BID, CTG}, the other 15 banks, and EIB alone. Within-cluster mean 0.212 against 0.093 between clusters.
- Silhouette 0.054 (close to 0 means little separation) and median stability against single windows ARI 0.41
  (IQR 0.17–0.56): the split is not stable from one window to the next.
- The private banks do not split into sub-clusters; they form one loose group.

Size: the three state banks are also the largest listed banks, so ownership and size are confounded and we cannot
say which of the two the pattern follows.

## 5.4 Q4 — How sensitive are the results to the threshold and the window length?

**Answer.** Edge counts and the timing of peaks are sensitive; bank rankings and correlation levels are not.
Between thresholds 0.40 and 0.60, the PageRank order stays close to the default (Spearman ≥ 0.91) and at least
74% of banks keep their tier. Changing the window to 120 or 500 days keeps rankings close (Spearman 0.87–0.88,
75–80% same tier) but moves the peaks in time. The main conclusions of Q1–Q3 therefore hold; exact dates of peaks
depend on the window length.

Threshold (250-day windows, raw):

| Threshold | Mean edges | Density | PageRank Spearman vs 0.50 | Same tier vs 0.50 |
|---|---|---|---|---|
| 0.30 | 129.4 | 0.84 | 0.946 | 71% |
| 0.40 | 109.0 | 0.70 | 0.930 | 79% |
| 0.50 | 79.0 | 0.51 | 1.000 | 100% |
| 0.60 | 43.8 | 0.28 | 0.911 | 74% |
| 0.70 | 11.4 | 0.08 | 0.814 | 47% |

- Edges fall from 129 to 11 across the range. At 0.70 the network is too sparse (density 0.08) and only 47% of banks
  keep their tier, so the high end is not reliable.
- In residual mode the same threshold gives almost no edges (1.9 on average at 0.50), which is why residual uses the
  matched-density threshold.

Window length:

| Length | Last window raw / residual | Residual peak (window end) | Avg-corr series vs 250 (Pearson raw / residual) | PageRank Spearman vs 250 | Same tier vs 250 |
|---|---|---|---|---|---|
| 120 | 0.338 / 0.190 | 0.392 (2022-01-28) | 0.76 / 0.78 | 0.87 | 80% |
| 250 | 0.437 / 0.203 | 0.305 (2022-07-27) | — | — | — |
| 500 | 0.479 / 0.186 | 0.227 (2023-05-18) | 0.55 / 0.58 | 0.88 | 75% |

- Average levels hardly change (mean difference against 250 days below 0.006), but longer windows smooth and delay
  peaks: the residual peak moves from early 2022 (120 days) to mid-2022 (250) and mid-2023 (500).
- Short windows react most to single events: the April 2025 raw jump is largest with 120 days (raw peak 0.629).
- The 2022 bank-specific peak (Q2, episode B) appears at all three lengths; only its date and height change.

## 5.5 Summary

1. **Q1:** MBB is the most persistent center; the center shifts over time and disappears when the network is very dense (2022–2023).
2. **Q2:** connectedness rose in 2020, mid-2021 to mid-2022 and April 2025; only the 2021–2022 rise (and a slower 2025–2026 rise) remains after removing the VN-Index.
3. **Q3:** a weak state-versus-private split after removing the market; no strong clusters; size cannot be separated from ownership.
4. **Q4:** rankings are robust for thresholds 0.40–0.60 and across window lengths; edge counts and peak dates are not.
