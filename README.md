# Risk Co-movement Network Among Vietnamese Listed Banks (2019–2026)

Interactive visualization of stock-price co-movement among 19 Vietnamese listed banks.
The app provides linked Network, Matrix, Ranking, Timeline, and Analysis views over
88 rolling windows of daily log returns, with raw and VN-Index-residual modes.

**Status:** interface and analysis views implemented; final wording pass, human evaluation,
and deployment/video are pending. See `report/S6_evaluation.md` for verification and known issues.

## Team

- Lê Nguyễn Trúc Phương — team leader, schema, ownership groups, deployment
- Bùi Tuấn Đạt — interface, shared state/data layer, matrix/ranking/timeline/analysis
- Bùi Văn Lợi — data pipeline, centrality, clustering, sensitivity, verification
- Nguyễn Trí Tín — network view

## Run locally

The app is static and offline-first. D3 is vendored; no CDN or ES modules are used.

```bash
# HTTP mode (fetches data/processed/*.json|csv)
python -m http.server 8000
# open http://localhost:8000

# file:// mode uses the generated bundle
python src/make_bundle.py
# open index.html directly
```

After any change in `data/processed/`, regenerate and check the bundle:

```bash
python src/make_bundle.py
python src/make_bundle.py --check
```

## Verification

```bash
python src/test_data.py       # data/regression harness (Node)
python src/test_layout.py     # headless Chrome layout + matrix ordering
python src/test_analysis.py   # headless Chrome Analysis + linking
python src/verify.py          # independent Python recomputation
```

`src/test_layout.py` and `src/test_analysis.py` require Chrome; set `CHROME_PATH` if needed.

## Data and method

- Source: vnstock (VCI community edition); daily log returns.
- Windows: 250 trading days, step 20; 88 windows ending 2019-10-09 through 2026-09-30.
- Residual mode removes the VN-Index component via within-window beta.
- Residual matched threshold uses the raw edge count with a floor of 0.05.
- PageRank is computed over active banks only; inactive banks are null, never zero.
- Ownership groups and schemas are documented in `docs/schema.md`.

## Repository layout

- `index.html`, `css/`, `js/` — static web app.
- `data/raw/` — immutable source prices/index.
- `data/processed/` — generated datasets consumed by the web.
- `src/` — data pipeline, exports, bundle builder, regression probes.
- `docs/` — schema, verification logs, sensitivity tables.
- `report/` — design/evaluation drafts, figures, slide/video outlines.

## Scientific limit

This is a proxy network built from stock-price co-movement. It does not imply causation,
actual contagion, or systemic importance. The app banner states this limit persistently.