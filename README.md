# Risk Co-movement Network Among Vietnamese Listed Banks (2019–2026)

Interactive web visualization of stock-price co-movement among 19 Vietnamese listed banks. Course project for Data Science and Data Visualization.

The tool has linked Network, Matrix, Ranking, Timeline and Analysis views over 88 rolling windows of daily log returns, in two modes: `raw` and `residual` (VN-Index effect removed).

**Status:** interface and analysis views implemented. Remaining: human evaluation, report, deployment on GitHub Pages. See `report/S6_evaluation.md` for verification results and known issues.

The network is a **proxy network** built from daily stock-price correlations, because bilateral interbank lending data is not public. It shows **co-movement, not causation, contagion or systemic importance**.

## Key questions

1. Which banks sit at the center of the network, and how does that change over time?
2. When does sector-wide connectedness rise, and how much remains after removing the VN-Index effect?
3. Do banks form clusters (by ownership group or size)?
4. How sensitive are the results to the correlation threshold and the window length?

## Data

- Source: `vnstock` (VCI, community edition), daily closing prices of 20 listed banks and the VN-Index, 02/10/2018 – 30/09/2026.
- SSB is excluded (about 69% of trading days). 19 banks remain.
- Daily log returns, rolling window of 250 trading days with a step of 20 days: 88 windows (09/10/2019 – 30/09/2026), 171 bank pairs, two modes (`raw` and `residual`).
- `residual` = bank return minus beta × VN-Index return, beta estimated inside each window.
- Residual edges use a matched threshold: same edge count as raw, never below 0.05.
- PageRank is computed over active banks only; banks without data are `null`, never zero.
- Early windows have fewer banks (15 in the first window).
- Ownership groups (`state`: VCB, BID, CTG; all others `private`) and sources: [`docs/schema.md`](docs/schema.md) section 5.

Full field description: [`docs/schema.md`](docs/schema.md).

## Repository structure

```
DSDV-Project/
├── index.html                app shell: tabs, controls, legend, About text
├── css/
│   ├── style.css
│   └── network.css
├── js/
│   ├── state.js              shared UI state (mode, windowIndex, threshold, selectedBank, ...)
│   ├── data.js               data loader, edges, PageRank, centrality lookup, self-check
│   ├── ui.js                 shared palette and tooltip
│   ├── main.js               wires controls, tabs and views together
│   ├── data_bundle.js        generated copy of the data, so index.html also works from file://
│   ├── vendor/d3.v7.min.js   D3, kept in the repo for offline use
│   ├── network.js            network view (Tín)
│   ├── matrix.js             matrix view (Đạt)
│   ├── table.js              ranking table (Đạt)
│   ├── timeline.js           connectedness timeline (Đạt)
│   └── analysis.js           Q1, Q3, Q4 views (Đạt)
├── data/
│   ├── raw/                  prices.csv, vnindex.csv (never edit)
│   └── processed/            returns, correlations, summary, network_data.json,
│                             centrality.json, cluster_order.json, sensitivity.json
├── src/
│   ├── build_dataset.py      raw → processed
│   ├── export_centrality.py  network_data.json → centrality.json
│   ├── export_clusters.py    network_data.json → cluster_order.json
│   ├── sensitivity.py        window and threshold sensitivity → sensitivity.json, docs/sensitivity/
│   ├── make_bundle.py        processed → js/data_bundle.js
│   ├── verify.py             independent Python recomputation, compared with the web values
│   └── test_*.py, *_probe.html   regression tests for data, layout and Analysis
├── docs/
│   ├── schema.md             data schema v1, ownership sources, shared state names
│   ├── sensitivity/          Q4 tables and figures
│   ├── verify_log.txt        output of verify.py
│   └── web_selfcheck_log.txt, internal_evaluation.md
├── report/                   report sections, figures, slide and video outlines
├── requirements.txt
└── README.md
```

## How to run

Requires Python 3. Run every command from the repository root.

```bash
git clone https://github.com/wwlpp/DSDV-Project.git
cd DSDV-Project
pip install -r requirements.txt
```

### Rebuild the data

Do this whenever `data/raw/` or the ownership groups change, and commit all outputs:

```bash
python src/build_dataset.py       # raw -> processed (returns, correlations, summary, network_data.json)
python src/export_centrality.py   # network_data.json -> centrality.json
python src/export_clusters.py     # network_data.json -> cluster_order.json
python src/sensitivity.py         # -> sensitivity.json and docs/sensitivity/
python src/make_bundle.py         # processed -> js/data_bundle.js
python src/make_bundle.py --check # must print: OK: bundle matches sources
```

`centrality.json`, `cluster_order.json`, `sensitivity.json` and `data_bundle.js` do not update by themselves. If you skip a step, the web shows old numbers.

Options for the first script:

```bash
python src/build_dataset.py --raw-dir data/raw --out-dir data/processed --window 250 --step 20
```

Expected output: 19 banks, 88 windows, and in the last window an average correlation of 0.436 (raw) and 0.203 (residual).

### View the web tool

Option 1, no server needed: open `index.html` directly in the browser. It reads `js/data_bundle.js`.

Option 2, from a local server (reads the JSON files directly):

```bash
python -m http.server 8000
```

Then open <http://localhost:8000/>. D3 is included in `js/vendor/`; no internet is needed. The deployed version will be on GitHub Pages.

## Verification

```bash
python src/verify.py            # web values vs independent Python, must print ALL CHECKS PASSED
python src/test_data.py         # data and regression tests
python src/test_layout.py       # headless Chrome layout and matrix ordering
python src/test_analysis.py     # headless Chrome Analysis tab and linked selection
```

The two `test_layout` and `test_analysis` scripts need Chrome. Set `CHROME_PATH` if it is not found. Results are logged in `docs/verify_log.txt` and `report/S6_evaluation.md`.

## Reading the results

- Edges mean that two stocks moved together in the window. They do not mean that one bank causes risk for another.
- Centrality in a correlation network is not systemic importance. Large state-owned banks can rank low.
- The 2022 rise and the early-2025 jump in raw connectedness are described, not explained.
- PageRank scores near the top are very close, so rankings should be read by tier (Core / Middle / Periphery).
- Clusters are weak (silhouette 0.054) and not stable between windows. Read them as a tendency.
- MBB (military-linked) and STB (VAMC holds 32.5%) are classified `private` under the rule, but have State links.

## Team

| Member | Student ID | Role |
|---|---|---|
| Lê Nguyễn Trúc Phương | ITDSIU25029 | Data processing, team leader |
| Bùi Văn Lợi | ITDSIU25021 | Analysis |
| Nguyễn Trí Tín | ITDSIU25047 | Network view |
| Bùi Tuấn Đạt | ITDSIU24013 | Matrix, ranking, timeline, Analysis tab, layout |

## Working rules

- Each member works on their own branch (`name/task`) and merges to `main` by pull request. The leader reviews.
- `data/raw/` is never edited by hand.
- After a data change run the rebuild commands above and commit the outputs.
- Any change to the schema or the shared state names (`mode`, `windowIndex`, `threshold`, `selectedBank`) must be announced to the whole team first.
- After the feature freeze only bug fixes.

## License

MIT, see [`LICENSE`](LICENSE).
