/* Analysis view (M8) — plan v3 Q1/Q3/Q4.
 * Q1: tier heatmap at default settings (raw, threshold 0.50) from centrality.json.
 * Q3: ownership-group mean lines + IQR bands, with pair counts.
 * Q4: 4A edges/density vs threshold at the current window; 4B window-length
 *     series from sensitivity.json; 4C Spearman + tier agreement vs default.
 * All reads go through DSDV.data; clicks write the frozen shared state. */
window.DSDV = window.DSDV || {};
DSDV.views = DSDV.views || {};

DSDV.views.analysis = (function () {
  const data = () => DSDV.data;
  const state = () => DSDV.state;
  const ui = DSDV.ui;
  const parseDate = d3.utcParse('%Y-%m-%d');
  const TIER_COLORS = { Core: '#14304f', Middle: '#6baed6', Periphery: '#c6dbef', isolated: '#bdbdbd' };
  const GROUP_LINE = { ss: '#d95f02', pp: '#1b9e77', sp: '#5a6675' };

  let host = null, tabsEl = null, section = 'q1';
  const built = {};

  function groupOrder() {
    const banks = data().banks();
    const byGroup = g => banks.filter(b => (b.group === 'state') === (g === 'state'))
      .map(b => b.id).sort();
    return byGroup('state').concat(byGroup('private'));
  }

  function init(el) {
    host = el;
    el.innerHTML =
      '<div class="an-tabs" role="tablist" aria-label="Analysis questions">' +
      '<button type="button" data-sec="q1" class="on">Q1 · Centrality over time</button>' +
      '<button type="button" data-sec="q3">Q3 · Ownership groups</button>' +
      '<button type="button" data-sec="q4">Q4 · Sensitivity</button>' +
      '</div><div class="an-body"></div>';
    tabsEl = el.querySelector('.an-tabs');
    tabsEl.querySelectorAll('button').forEach(btn =>
      btn.addEventListener('click', () => {
        section = btn.dataset.sec;
        render(state().get());
      }));
    render(state().get());
  }

  function body() { return host.querySelector('.an-body'); }

  function render(s) {
    if (!host) return;
    tabsEl.querySelectorAll('button').forEach(b => {
      const on = b.dataset.sec === section;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    });
    if (!built[section]) built[section] = build(section);
    Object.keys(built).forEach(k => { built[k].root.hidden = k !== section; });
    built[section].update(s);
  }

  function build(name) {
    const root = document.createElement('div');
    root.className = 'an-section';
    body().appendChild(root);
    if (name === 'q1') return buildQ1(root);
    if (name === 'q3') return buildQ3(root);
    return buildQ4(root);
  }

  /* ---------- Q1 ---------- */
  function buildQ1(root) {
    const d = data();
    const ids = groupOrder();
    const bankIndex = {};
    d.bankIds().forEach((id, k) => { bankIndex[id] = k; });
    const ends = d.windows().map(w => w.end);
    const CW = 9, CH = 14, LBL = 48, TOP = 24;
    const W = LBL + ends.length * CW + 10;
    const H = TOP + ids.length * CH + 46;
    root.innerHTML =
      '<p class="an-note">Tier heatmap at default settings (raw, threshold 0.50), from centrality.json. ' +
      'Click a cell to jump to that window and select the bank.</p>' +
      '<div class="an-chart"></div><div class="an-legend"></div>';
    const svg = d3.select(root.querySelector('.an-chart')).append('svg')
      .attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Bank tier heatmap across windows');
    const defs = svg.append('defs');
    const stripe = defs.append('pattern').attr('id', 'an-null')
      .attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse')
      .attr('patternTransform', 'rotate(45)');
    stripe.append('rect').attr('width', 6).attr('height', 6).attr('fill', '#f5f5f5');
    stripe.append('line').attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 6)
      .attr('stroke', '#bdbdbd').attr('stroke-width', 3);

    const cen = d.centrality();
    const cells = [];
    ids.forEach((id, r) => {
      ends.forEach((end, i) => {
        const entry = cen && cen.windows[i] && cen.windows[i].metrics['0.50'] &&
          cen.windows[i].metrics['0.50'].raw;
        let tier = null, pr = null;
        if (entry) {
          const k = bankIndex[id];
          pr = entry.pagerank[k];
          if (pr != null) tier = d.tier(pr, entry.degree[k], cen.windows[i].n_active);
        }
        cells.push({ id, i, end, r, tier, pr });
      });
    });
    const cellSel = svg.append('g').selectAll('rect').data(cells, c => c.id + '|' + c.i)
      .join('rect')
      .attr('class', 'an-cell')
      .attr('x', c => LBL + c.i * CW).attr('y', c => TOP + c.r * CH)
      .attr('width', CW - 1).attr('height', CH - 1)
      .attr('fill', c => c.tier ? TIER_COLORS[c.tier] : 'url(#an-null)')
      .on('mousemove', (ev, c) => ui.showTip(ev,
        '<b>' + c.id + '</b> · window ending ' + c.end + '<br>' +
        (c.tier ? c.tier + ' · PageRank ' + (c.pr * 100).toFixed(2) + '%' : 'N/A – no data')))
      .on('mouseleave', ui.hideTip)
      .on('click', (ev, c) => state().set({ windowIndex: c.i, selectedBank: c.id }, 'analysis'));

    svg.append('g').selectAll('text').data(ids).join('text')
      .attr('x', LBL - 6).attr('y', (id, r) => TOP + r * CH + CH / 2)
      .attr('text-anchor', 'end').attr('dominant-baseline', 'central')
      .attr('font-size', 11).text(id => id);
    const x = d3.scaleUtc().domain([parseDate(ends[0]), parseDate(ends[ends.length - 1])])
      .range([LBL, LBL + (ends.length - 1) * CW]);
    svg.append('g').attr('transform', 'translate(0,' + (TOP + ids.length * CH + 4) + ')')
      .call(d3.axisBottom(x).ticks(d3.utcYear.every(1)).tickFormat(d3.utcFormat('%Y')).tickSizeOuter(0))
      .attr('font-size', 10);

    const winMark = svg.append('rect').attr('class', 'an-winmark')
      .attr('y', TOP - 1).attr('height', ids.length * CH + 2).attr('width', CW)
      .attr('fill', 'none').attr('stroke', '#08306b').attr('stroke-width', 1.5);
    const bankMark = svg.append('rect').attr('class', 'an-bankmark')
      .attr('x', LBL - 1).attr('width', ends.length * CW + 2).attr('height', CH)
      .attr('fill', 'none').attr('stroke', '#08306b').attr('stroke-width', 1.5);

    const legend = root.querySelector('.an-legend');
    legend.innerHTML = ['Core', 'Middle', 'Periphery', 'isolated'].map(t =>
      '<span class="an-leg"><span class="an-swatch" style="background:' + TIER_COLORS[t] + '"></span>' + t + '</span>').join('') +
      '<span class="an-leg"><span class="an-swatch an-swatch-null"></span>No data</span>';

    return {
      root,
      update(s) {
        winMark.attr('x', LBL + s.windowIndex * CW - 0.5);
        const r = ids.indexOf(s.selectedBank);
        bankMark.style('display', r < 0 ? 'none' : null).attr('y', TOP + r * CH - 0.5);
      }
    };
  }

  /* ---------- Q3 ---------- */
  function buildQ3(root) {
    const d = data();
    const banks = {};
    d.banks().forEach(b => { banks[b.id] = b.group; });
    const pairs = d.pairs().map((p, k) => ({
      k, a: d.bankIds()[p[0]], b: d.bankIds()[p[1]]
    }));
    const groups = {
      ss: pairs.filter(p => banks[p.a] === 'state' && banks[p.b] === 'state'),
      pp: pairs.filter(p => banks[p.a] === 'private' && banks[p.b] === 'private'),
      sp: pairs.filter(p => banks[p.a] !== banks[p.b])
    };
    const ends = d.windows().map(w => w.end);
    const dates = ends.map(parseDate);
    const W = 900, H = 300, M = { top: 16, right: 16, bottom: 28, left: 46 };
    const iw = W - M.left - M.right, ih = H - M.top - M.bottom;
    root.innerHTML =
      '<p class="an-note">Mean pair correlation by ownership group, with 25–75% band. ' +
      'State–state has only ' + groups.ss.length + ' pairs; treat its average as indicative. ' +
      'Click to change the window.</p><div class="an-chart"></div><div class="an-legend"></div>';
    const svg = d3.select(root.querySelector('.an-chart')).append('svg')
      .attr('viewBox', '0 0 ' + W + ' ' + H).attr('role', 'img')
      .attr('aria-label', 'Ownership group correlation over time');
    const g = svg.append('g').attr('transform', 'translate(' + M.left + ',' + M.top + ')');
    const x = d3.scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([0, iw]);
    const y = d3.scaleLinear().domain([-0.2, 0.8]).range([ih, 0]);
    g.append('g').attr('class', 'an-grid').selectAll('line').data(y.ticks(6)).join('line')
      .attr('x1', 0).attr('x2', iw).attr('y1', v => y(v)).attr('y2', v => y(v));
    g.append('g').attr('transform', 'translate(0,' + ih + ')')
      .call(d3.axisBottom(x).ticks(d3.utcYear.every(1)).tickFormat(d3.utcFormat('%Y')).tickSizeOuter(0));
    g.append('g').call(d3.axisLeft(y).ticks(6).tickSizeOuter(0));
    const area = d3.area().defined(v => v != null)
      .x((v, i) => x(dates[i])).y0(v => y(v[0])).y1(v => y(v[1]));
    const line = d3.line().defined(v => v != null)
      .x((v, i) => x(dates[i])).y(v => y(v));
    const paths = {}, bands = {};
    ['ss', 'pp', 'sp'].forEach(k => {
      bands[k] = g.append('path').attr('fill', GROUP_LINE[k]).attr('opacity', 0.12);
      paths[k] = g.append('path').attr('fill', 'none').attr('stroke', GROUP_LINE[k])
        .attr('stroke-width', 1.8).attr('stroke-dasharray', k === 'sp' ? '5 4' : null);
    });
    const marker = g.append('line').attr('y1', 0).attr('y2', ih)
      .attr('stroke', '#08306b').attr('stroke-width', 1.2).attr('opacity', 0.7);
    g.append('rect').attr('width', iw).attr('height', ih).attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('click', ev => {
        const px = d3.pointer(ev, g.node())[0];
        const i = d3.bisector(dt => dt).center(dates, x.invert(Math.max(0, Math.min(iw, px))));
        state().set({ windowIndex: Math.max(0, Math.min(dates.length - 1, i)) }, 'analysis');
      });
    root.querySelector('.an-legend').innerHTML =
      '<span class="an-leg"><span class="an-swatch" style="background:' + GROUP_LINE.ss + '"></span>State–state (n=' + groups.ss.length + ')</span>' +
      '<span class="an-leg"><span class="an-swatch" style="background:' + GROUP_LINE.pp + '"></span>Private–private (n=' + groups.pp.length + ')</span>' +
      '<span class="an-leg"><span class="an-swatch" style="background:' + GROUP_LINE.sp + '"></span>State–private (n=' + groups.sp.length + ')</span>';

    function series(mode) {
      const out = {};
      Object.keys(groups).forEach(k => {
        const mean = [], band = [];
        d.windows().forEach(w => {
          const vals = groups[k].map(p => w[mode][p.k]).filter(v => v != null).sort((a, b) => a - b);
          if (!vals.length) { mean.push(null); band.push(null); return; }
          mean.push(d3.mean(vals));
          band.push([d3.quantile(vals, 0.25), d3.quantile(vals, 0.75)]);
        });
        out[k] = { mean, band };
      });
      return out;
    }

    return {
      root,
      update(s) {
        const sr = series(s.mode);
        ['ss', 'pp', 'sp'].forEach(k => {
          paths[k].attr('d', line(sr[k].mean));
          bands[k].attr('d', area(sr[k].band));
        });
        marker.attr('x1', x(dates[s.windowIndex])).attr('x2', x(dates[s.windowIndex]));
      }
    };
  }

  /* ---------- Q4 ---------- */
  function buildQ4(root) {
    root.innerHTML =
      '<div class="an-q4a"><h3>4A · Edges and density vs threshold (current window)</h3><div class="an-chart"></div></div>' +
      '<div class="an-q4b"><h3>4B · Average correlation by window length</h3><div class="an-chart"></div></div>' +
      '<div class="an-q4c"><h3>4C · Ranking agreement vs threshold 0.50</h3><div class="an-table"></div></div>';
    const a = buildQ4A(root.querySelector('.an-q4a .an-chart'));
    const b = buildQ4B(root.querySelector('.an-q4b .an-chart'));
    const c = buildQ4C(root.querySelector('.an-q4c .an-table'));
    return { root, update(s) { a.update(s); b.update(s); c.update(s); } };
  }

  function buildQ4A(hostEl) {
    const d = data();
    const thresholds = d3.range(0.05, 0.901, 0.05).map(v => +v.toFixed(2));
    const W = 900, H = 260, M = { top: 16, right: 52, bottom: 30, left: 46 };
    const iw = W - M.left - M.right, ih = H - M.top - M.bottom;
    const svg = d3.select(hostEl).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H)
      .attr('role', 'img').attr('aria-label', 'Edges and density versus threshold');
    const g = svg.append('g').attr('transform', 'translate(' + M.left + ',' + M.top + ')');
    const x = d3.scaleLinear().domain([0.05, 0.90]).range([0, iw]);
    const yE = d3.scaleLinear().domain([0, 171]).range([ih, 0]);
    const yD = d3.scaleLinear().domain([0, 1]).range([ih, 0]);
    g.append('g').attr('transform', 'translate(0,' + ih + ')')
      .call(d3.axisBottom(x).ticks(9).tickFormat(d3.format('.2f')).tickSizeOuter(0));
    g.append('g').call(d3.axisLeft(yE).ticks(6).tickSizeOuter(0));
    g.append('g').attr('transform', 'translate(' + iw + ',0)')
      .call(d3.axisRight(yD).ticks(5).tickFormat(d3.format('.0%')).tickSizeOuter(0));
    const lineE = d3.line().x(v => x(v.t)).y(v => yE(v.e));
    const lineD = d3.line().x(v => x(v.t)).y(v => yD(v.d));
    const rawPath = g.append('path').attr('fill', 'none').attr('stroke', ui.COLORS.raw).attr('stroke-width', 1.8);
    const resPath = g.append('path').attr('fill', 'none').attr('stroke', ui.COLORS.residual).attr('stroke-width', 1.8);
    const denPath = g.append('path').attr('fill', 'none').attr('stroke', '#9aa7ba').attr('stroke-width', 1.4).attr('stroke-dasharray', '4 3');
    const mark = g.append('line').attr('y1', 0).attr('y2', ih).attr('stroke', '#08306b').attr('stroke-width', 1.2);
    const markMatch = g.append('line').attr('y1', 0).attr('y2', ih).attr('stroke', '#6a51a3').attr('stroke-width', 1.2).attr('stroke-dasharray', '3 3');
    const cap = d3.select(hostEl).append('p').attr('class', 'an-note');
    return {
      update(s) {
        const w = d.window(s.windowIndex);
        const nAct = d.activeBanks(s.windowIndex).length;
        const denom = nAct * (nAct - 1) / 2 || 1;
        const raw = thresholds.map(t => ({ t, e: w.raw.filter(c => c != null && c >= t).length }));
        const res = thresholds.map(t => ({ t, e: w.residual.filter(c => c != null && c >= t).length }));
        const den = raw.map(v => ({ t: v.t, d: v.e / denom }));
        rawPath.attr('d', lineE(raw));
        resPath.attr('d', lineE(res));
        denPath.attr('d', lineD(den));
        mark.attr('x1', x(s.threshold)).attr('x2', x(s.threshold));
        const er = d.edges(s.windowIndex, s);
        const matched = s.mode === 'residual' && s.matchRawEdges;
        markMatch.style('display', matched ? null : 'none')
          .attr('x1', x(Math.max(0.05, Math.min(0.90, er.threshold))))
          .attr('x2', x(Math.max(0.05, Math.min(0.90, er.threshold))));
        cap.text('Window ending ' + w.end + ' · active banks ' + nAct +
          ' · solid: edge count (raw/residual at same threshold), dashed: raw density. ' +
          'Vertical navy = current slider' + (matched ? ', purple = matched residual threshold.' : '.'));
      }
    };
  }

  function buildQ4B(hostEl) {
    const d = data();
    const sens = d.sensitivity();
    if (!sens || !sens.window_length) {
      hostEl.innerHTML = '<p class="an-note">sensitivity.json is not available; 4B is hidden.</p>';
      return { update() {} };
    }
    const lengths = sens.window_length.lengths.map(String);
    const styles = { '120': '2 3', '250': null, '500': '6 4' };
    const W = 900, H = 300, M = { top: 16, right: 16, bottom: 28, left: 46 };
    const iw = W - M.left - M.right, ih = H - M.top - M.bottom;
    const svg = d3.select(hostEl).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H)
      .attr('role', 'img').attr('aria-label', 'Average correlation by window length');
    const g = svg.append('g').attr('transform', 'translate(' + M.left + ',' + M.top + ')');
    const allDates = lengths.flatMap(L => sens.window_length.series[L].end.map(parseDate));
    const x = d3.scaleUtc().domain(d3.extent(allDates)).range([0, iw]);
    const y = d3.scaleLinear().domain([0, 0.7]).range([ih, 0]);
    g.append('g').attr('transform', 'translate(0,' + ih + ')')
      .call(d3.axisBottom(x).ticks(d3.utcYear.every(1)).tickFormat(d3.utcFormat('%Y')).tickSizeOuter(0));
    g.append('g').call(d3.axisLeft(y).ticks(6).tickSizeOuter(0));
    const half = ih / 2;
    ['raw', 'residual'].forEach((mode, mi) => {
      const gg = g.append('g').attr('transform', 'translate(0,' + (mi * half) + ')');
      const yy = d3.scaleLinear().domain([0, 0.7]).range([half - 12, 0]);
      gg.append('g').call(d3.axisLeft(yy).ticks(3).tickSizeOuter(0)).attr('font-size', 9);
      gg.append('text').attr('x', 4).attr('y', 10).attr('font-size', 10).attr('fill', '#5a6675')
        .text(mode === 'raw' ? 'Raw' : 'Residual');
      const line = d3.line().defined(v => v != null)
        .x((v, i) => x(parseDate(sens.window_length.series[lengths[0]].end[i])))
        .y(v => yy(v));
      lengths.forEach(L => {
        const sr = sens.window_length.series[L];
        const ln = d3.line().defined(v => v != null)
          .x((v, i) => x(parseDate(sr.end[i]))).y(v => yy(v));
        gg.append('path').datum(sr[mode]).attr('fill', 'none')
          .attr('stroke', mode === 'raw' ? ui.COLORS.raw : ui.COLORS.residual)
          .attr('stroke-width', L === '250' ? 2 : 1.3)
          .attr('stroke-dasharray', styles[L]).attr('d', ln);
      });
    });
    d3.select(hostEl).append('p').attr('class', 'an-note')
      .text('Window lengths 120 / 250 / 500 trading days, step 20. X axis is window end date. ' +
        'Source: sensitivity.json (Lợi).');
    return { update() {} };
  }

  function spearman(a, b) {
    const pairs = a.map((v, i) => [v, b[i]]).filter(p => p[0] != null && p[1] != null);
    if (pairs.length < 3) return null;
    const rank = arr => {
      const idx = arr.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]);
      const r = new Array(arr.length);
      let i = 0;
      while (i < idx.length) {
        let j = i;
        while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
        const avg = (i + j) / 2 + 1;
        for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
        i = j + 1;
      }
      return r;
    };
    const ra = rank(pairs.map(p => p[0])), rb = rank(pairs.map(p => p[1]));
    const ma = d3.mean(ra), mb = d3.mean(rb);
    let num = 0, da = 0, db = 0;
    for (let i = 0; i < ra.length; i++) {
      const u = ra[i] - ma, v = rb[i] - mb;
      num += u * v; da += u * u; db += v * v;
    }
    return da && db ? num / Math.sqrt(da * db) : null;
  }

  function buildQ4C(hostEl) {
    const d = data();
    const windows = [0, Math.floor((d.windowCount() - 1) / 2), d.windowCount() - 1];
    const thresholds = ['0.30', '0.50', '0.70'];
    const table = document.createElement('table');
    table.className = 'an-table4c';
    hostEl.appendChild(table);
    const note = document.createElement('p');
    note.className = 'an-note';
    hostEl.appendChild(note);

    function variant(s) {
      return s.mode === 'raw' ? 'raw' : (s.matchRawEdges ? 'residual_matched' : 'residual');
    }

    return {
      update(s) {
        const cen = d.centrality();
        const v = variant(s);
        let html = '<thead><tr><th>Window ending</th>' +
          thresholds.map(t => '<th>ρ vs 0.50 / same tier @ ' + t + '</th>').join('') + '</tr></thead><tbody>';
        windows.forEach(i => {
          const w = cen && cen.windows[i];
          html += '<tr><td>' + d.window(i).end + '</td>';
          thresholds.forEach(t => {
            if (!w || !w.metrics[t] || !w.metrics[t][v] || !w.metrics['0.50'] || !w.metrics['0.50'][v]) {
              html += '<td>—</td>'; return;
            }
            const a = w.metrics[t][v], b = w.metrics['0.50'][v];
            const rho = spearman(a.pagerank, b.pagerank);
            let agree = 0, n = 0;
            a.pagerank.forEach((pr, k) => {
              if (pr == null || b.pagerank[k] == null) return;
              const ta = d.tier(pr, a.degree[k], w.n_active);
              const tb = d.tier(b.pagerank[k], b.degree[k], w.n_active);
              agree += ta === tb ? 1 : 0; n++;
            });
            html += '<td>' + (rho == null ? '—' : rho.toFixed(3)) + ' / ' +
              (n ? Math.round(100 * agree / n) + '%' : '—') + '</td>';
          });
          html += '</tr>';
        });
        html += '</tbody>';
        table.innerHTML = html;
        note.textContent = 'Mode: ' + s.mode + (s.mode === 'residual' ? (s.matchRawEdges ? ' (matched)' : ' (same threshold)') : '') +
          '. Spearman over active banks; same-tier share uses the D7 convention. Source: centrality.json.';
      }
    };
  }

  function update(s) {
    if (s.activeTab !== 'analysis') return;
    render(s);
  }

  return { init, update };
})();