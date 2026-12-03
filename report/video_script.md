# Video script — 2–3 minutes (plan §10)

Target: 1080p, English subtitles. Record from GitHub Pages if deployed; otherwise
from a fresh clone via `file://` with network disabled. Do not commit the video file.

## 0:00–0:20 — Question and proxy

"Can we see which Vietnamese banks move together, and how much of that is just the market?
We use stock-price co-movement as a proxy, not lending exposures. The banner states the limit:
this is descriptive co-movement only, not a measure of systemic importance."

Show: header + banner, default Network.

## 0:20–0:50 — Raw and the 2025 jump

"Raw correlation jumps in the window ending 2025-04-18, from 0.38 to 0.52, while residual
moves only 0.09 to 0.11. Much of that raw jump is market-wide."

Show: Timeline jump button "Apr 2025", tooltip raw/residual.

## 0:50–1:20 — Residual and the balanced panel

"After removing the VN-Index effect, residual connectedness peaks around windows ending
May–Aug 2022. The dashed line keeps only the 15 banks present since 2019, so sample entry
is not mistaken for a rise in co-movement."

Show: Timeline jump "May–Aug 2022", balanced dashed line, entry markers.

## 1:20–1:50 — Matrix reads one pair

"At window ending 2022-07-27, TCB–MBB residual is 0.642. The pair panel shows raw, residual,
difference, and whether it is an edge at the matched threshold. The same bank is highlighted
across Network, Ranking, and Timeline."

Show: Matrix residual, select TCB–MBB, pair panel, switch Network/Ranking.

## 1:50–2:20 — Analysis and sensitivity

"Q1 shows tiers over time; Q3 compares ownership groups with pair counts and IQR bands;
Q4 checks threshold and window-length sensitivity. Rankings are read by tier, not by tiny
numeric differences."

Show: Analysis Q1 → Q3 → Q4.

## 2:20–2:40 — Limits and verification

"Numbers are checked against Python: max PageRank difference 5e-6 over 2376 cases.
This is descriptive co-movement only; clusters are weak, and centrality is not systemic importance."

Show: About / self-check summary, banner.