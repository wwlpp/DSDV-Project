# Report skeleton: S1 and S2 (draft)

## S1. Introduction and questions

**Problem.** Banks are linked through lending, deposits and shared investors, but bilateral interbank data is not public. We build a proxy network from daily stock-price co-movement of 19 Vietnamese listed banks and make it interactive.

**What the network is.** Edge = two stocks moved together in a 250-day window. It shows co-movement only; the app banner states what it does not imply.

**Questions.**
1. Which banks are central, and how does this change over time?
2. When does sector-wide connectedness rise, and how much remains after removing the VN-Index effect?
3. Do banks form clusters (by ownership group or size)?
4. How sensitive are the results to the threshold and the window length?

**Contribution.** One tool with linked network, matrix, ranking and timeline views, plus a Python check that web values equal Python values (difference below 0.001).

**Report map.** S2 data, S3 method, S4 interface, S5 results, S6 evaluation, S7 limitations.

## S2. Data

| Item | Value |
|---|---|
| Source | `vnstock` (VCI, community edition) |
| Period | 02/10/2018 to 30/09/2026 |
| Banks | 19 (SSB excluded: about 69% of trading days) |
| Market index | VN-Index |
| Returns | daily log return `ln(P_t / P_t-1)` |
| Windows | 250 trading days, step 20: 88 windows, 09/10/2019 to 30/09/2026 |
| Pairs | 171 per window, two modes (raw, residual) |

**Residual.** Bank return minus beta x VN-Index return, beta estimated inside each window.

**Missing data.** A bank is `null` in a window if it has under 80% of the days. Banks with data: 15 in the first 23 windows, 16 in 3, 18 in 1, 19 in the last 61. Late listings: NAB (10/2020), MSB and ABB (12/2020), OCB (01/2021).

**Ownership groups.** `state` = State is majority shareholder: VCB, BID, CTG. All other 16 are `private`. Borderline: MBB (military-linked) and STB (VAMC holds 32.5%). Sources in `docs/schema.md` section 5. TPB, VIB and NAB are not individually verified: check annual reports before submitting.

**Check values (last window).** Average correlation raw 0.4365, residual 0.2026.

**Data limits.** Free community data source; prices not adjusted by us beyond what the source provides (confirm); the first 23 windows cover only 15 banks, so early averages are not comparable to later ones (balanced 15-bank panel is shown for this reason).
