/* Network view (Option A) — Interface 1, Tín. Plan v3 §4 contract:
 *   DSDV.views.network = { init(el), update(state, changedKeys) }
 * Reads everything through DSDV.data (edges, activeBanks, metrics, tier) and writes
 * only the frozen shared fields selectedBank / selectedPair. Layout, zoom, hover and
 * the simulation are view-local and never go into DSDV.state.
 *
 * Encodings
 *   node fill   = ownership group (DSDV.ui.GROUP_COLORS, D4); grey dashed = no data (N/A)
 *   node radius ∝ √PageRank, fixed domain so sizes are comparable across windows
 *   edge width  ∝ correlation, edge colour = mode colour (DSDV.ui.COLORS)
 * Visual attributes are set inline (not by CSS class) so PNG export keeps them. */
window.DSDV = window.DSDV || {};
DSDV.views = DSDV.views || {};

DSDV.views.network = (function () {
  const data = () => DSDV.data;
  const state = () => DSDV.state;
  const ui = DSDV.ui;

  // Geometry (SVG user units; the SVG scales to the card width via viewBox)
  const W = 900, H = 580;
  const LEGEND_W = 160;                // fixed legend column on the right
  const PW = W - LEGEND_W - 10;         // plot width
  const SHELF_H = 46;                   // bottom strip for banks without data
  const PH = H - SHELF_H;               // plot height
  const PAD = 26;

  // Colours (frozen palette lives in ui.js / style.css :root)
  const NULL_FILL = '#bdbdbd', NULL_STROKE = '#8c8c8c';
  const SELECT = '#08306b', INK = '#252525', MUTED = '#5a6675';
  const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';

  // Scales — fixed domains (not per window) so a bigger node always means more PageRank
  const rScale = d3.scaleSqrt().domain([0, 0.25]).range([0, 30]).clamp(true);
  const radius = pr => pr == null ? 7 : Math.max(5, rScale(pr));
  const wScale = d3.scaleLinear().domain([0.05, 1]).range([0.6, 6]).clamp(true);

  // View-local state
  let host = null, svg = null, zoomG = null, linkG = null, nodeG = null, shelfG = null;
  let emptyMsg = null, detailEl = null, zoom = null, sim = null;
  const nodes = new Map();              // id -> persistent node object (keeps x/y between windows)
  let links = [];                       // current edges [{key, source, target, c}]
  let neighbours = new Map();           // id -> Set(ids) in the current network
  let current = null;                   // last rendered snapshot {s, m, er, active, ...}
  let hoverId = null;
  let dirty = true;                     // structure changed while the tab was hidden
  let lastKey = '';

  const pairKey = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  const idOf = v => typeof v === 'object' ? v.id : v;

  /* ---------- init ---------- */

  function init(el) {
    host = el;
    el.innerHTML =
      '<div class="net-toolbar">' +
        '<span class="net-hint">Drag nodes · scroll / pinch to zoom · click a bank to select · ' +
        'click an edge to select the pair · Esc clears</span>' +
        '<span class="net-buttons">' +
          '<button type="button" data-act="fit">Reset zoom</button>' +
          '<button type="button" data-act="relayout">Re-run layout</button>' +
          '<button type="button" data-act="png">Export PNG</button>' +
        '</span>' +
      '</div>' +
      '<div class="net-canvas"></div>' +
      '<div class="net-detail" aria-live="polite"></div>';

    detailEl = el.querySelector('.net-detail');
    el.querySelector('[data-act="fit"]').addEventListener('click', resetZoom);
    el.querySelector('[data-act="relayout"]').addEventListener('click', relayout);
    el.querySelector('[data-act="png"]').addEventListener('click', exportPNG);

    svg = d3.select(el.querySelector('.net-canvas')).append('svg')
      .attr('viewBox', '0 0 ' + W + ' ' + H)
      .attr('role', 'img')
      .attr('aria-label', 'Co-movement network of listed Vietnamese banks')
      .attr('font-family', FONT)
      .style('user-select', 'none');

    // Background: catches zoom/pan and clicks that clear the selection
    svg.append('rect').attr('class', 'net-bg')
      .attr('width', PW).attr('height', PH).attr('fill', '#ffffff')
      .on('click', () => state().set({ selectedBank: null, selectedPair: null }, 'network'));

    svg.append('clipPath').attr('id', 'net-clip')
      .append('rect').attr('width', PW).attr('height', PH);

    const plot = svg.append('g').attr('clip-path', 'url(#net-clip)');
    zoomG = plot.append('g');
    linkG = zoomG.append('g').attr('class', 'net-links');
    nodeG = zoomG.append('g').attr('class', 'net-nodes');

    emptyMsg = svg.append('text')
      .attr('x', PW / 2).attr('y', PH / 2).attr('text-anchor', 'middle')
      .attr('font-size', 13).attr('fill', MUTED).style('pointer-events', 'none');

    // Shelf for banks without data in the window (never drawn as zero-PageRank nodes)
    svg.append('line').attr('x1', 0).attr('x2', PW).attr('y1', PH + 0.5).attr('y2', PH + 0.5)
      .attr('stroke', '#d8dee8');
    svg.append('text').attr('x', 8).attr('y', PH + 28)
      .attr('font-size', 11).attr('fill', MUTED).text('No data in this window:');
    shelfG = svg.append('g').attr('transform', 'translate(150,' + (PH + 24) + ')');

    drawLegend(svg.append('g').attr('transform', 'translate(' + (W - LEGEND_W) + ',8)'));

    zoom = d3.zoom().scaleExtent([0.4, 5])
      .extent([[0, 0], [PW, PH]])
      .on('zoom', ev => zoomG.attr('transform', ev.transform));
    svg.call(zoom).on('dblclick.zoom', null);
    // Safety net for hover: raise() re-inserts nodes, which can swallow a mouseleave
    svg.on('mousemove.hover', ev => {
      if (hoverId && !ev.target.closest('g.node')) { hoverId = null; restyle(); }
    }).on('mouseleave.hover', () => {
      if (hoverId) { hoverId = null; ui.hideTip(); restyle(); }
    });

    // Persistent node objects, seeded on a circle in bank order: same start every load
    const banks = data().banks();
    banks.forEach((b, k) => {
      const a = 2 * Math.PI * k / banks.length;
      nodes.set(b.id, {
        id: b.id, group: b.group,
        x: PW / 2 + 170 * Math.cos(a), y: PH / 2 + 170 * Math.sin(a)
      });
    });

    sim = d3.forceSimulation()
      .force('link', d3.forceLink().id(d => d.id)
        .distance(l => 55 + (1 - l.c) * 150)
        .strength(l => 0.1 + 0.5 * l.c))
      .force('charge', d3.forceManyBody().strength(-240).distanceMax(420))
      .force('collide', d3.forceCollide(d => d.r + 13).iterations(2))
      .force('x', d3.forceX(PW / 2).strength(0.05))
      .force('y', d3.forceY(PH / 2).strength(0.07))
      .alphaDecay(0.035)
      .on('tick', ticked)
      .stop();
  }

  function drawLegend(g) {
    const GC = ui.GROUP_COLORS;
    let y = 10;
    const title = t => {
      g.append('text').attr('x', 0).attr('y', y).attr('font-size', 11)
        .attr('font-weight', 650).attr('fill', '#14304f').text(t);
      y += 16;
    };
    const row = (draw, label) => {
      draw(g, y);
      g.append('text').attr('x', 30).attr('y', y + 4).attr('font-size', 11).attr('fill', INK).text(label);
      y += 19;
    };

    title('Node colour');
    row((g, y) => g.append('circle').attr('cx', 10).attr('cy', y).attr('r', 6).attr('fill', GC.state), 'State-owned');
    row((g, y) => g.append('circle').attr('cx', 10).attr('cy', y).attr('r', 6).attr('fill', GC.private), 'Private');
    row((g, y) => g.append('circle').attr('cx', 10).attr('cy', y).attr('r', 6).attr('fill', NULL_FILL)
      .attr('stroke', NULL_STROKE).attr('stroke-dasharray', '2 2'), 'No data (N/A)');
    row((g, y) => g.append('circle').attr('cx', 10).attr('cy', y).attr('r', 6).attr('fill', '#fff')
      .attr('stroke', SELECT).attr('stroke-width', 2.5), 'Selected');

    y += 4; title('Node size = PageRank');
    // Side by side, bottom-aligned, so the biggest circle never covers the text
    const sizes = [0.05, 0.10, 0.20];
    const rMax = radius(sizes[sizes.length - 1]);
    let x = 0;
    sizes.forEach(p => {
      const r = radius(p);
      g.append('circle').attr('cx', x + r).attr('cy', y + 2 * rMax - r - 4).attr('r', r)
        .attr('fill', 'none').attr('stroke', MUTED);
      g.append('text').attr('x', x + r).attr('y', y + 2 * rMax + 9).attr('text-anchor', 'middle')
        .attr('font-size', 10.5).attr('fill', INK).text((p * 100).toFixed(0) + '%');
      x += 2 * r + 6;
    });
    y += 2 * rMax + 26;

    title('Edge width = correlation');
    const edgeRows = g.append('g').attr('class', 'legend-edges');
    [0.3, 0.5, 0.7, 0.9].forEach(c => {
      edgeRows.append('line').attr('x1', 0).attr('x2', 24).attr('y1', y).attr('y2', y)
        .attr('stroke-width', wScale(c)).attr('stroke', ui.COLORS.raw).attr('data-c', c);
      g.append('text').attr('x', 30).attr('y', y + 4).attr('font-size', 11).attr('fill', INK)
        .text('ρ = ' + c.toFixed(1));
      y += 17;
    });
    y += 6;
    ['Edge drawn when ρ ≥ threshold.', 'Grey nodes: no data (N/A),', 'never PageRank 0.',
     'Co-movement is a proxy only.'].forEach((t, k) =>
      g.append('text').attr('x', 0).attr('y', y + 13 * k).attr('font-size', 10)
        .attr('fill', MUTED).text(t));
  }

  /* ---------- update ---------- */

  const STRUCT_KEYS = ['mode', 'windowIndex', 'threshold', 'matchRawEdges'];

  function update(s, changed) {
    if (!svg) return;
    changed = changed || STRUCT_KEYS;
    const structural = changed.some(k => STRUCT_KEYS.includes(k));
    if (s.activeTab !== 'network') {            // hidden tab: skip work, redraw on return
      if (structural) dirty = true;
      sim.stop();
      return;
    }
    if (structural || dirty || !current) {
      rebuild(s);
      dirty = false;
    } else {
      current.s = s;
    }
    restyle();
    if (structural || changed.includes('selectedBank') || changed.includes('activeTab')) raiseSelection(s);
    renderDetail();
  }

  function rebuild(s) {
    const d = data();
    const i = s.windowIndex;
    const er = d.edges(i, s);
    const m = d.metrics(i, s);
    const active = d.activeBanks(i);
    const activeSet = new Set(active);
    const nAct = active.length;

    // Node attributes for this window
    nodes.forEach(n => {
      n.active = activeSet.has(n.id);
      n.pr = m.pagerank[n.id];
      n.degree = m.degree[n.id];
      n.strength = m.strength[n.id];
      n.tier = n.active ? d.tier(n.pr, n.degree, nAct) : null;
      n.r = radius(n.active ? n.pr : null);
    });

    // A bank entering the sample starts near the centre instead of at its stale seed
    active.forEach(id => {
      const n = nodes.get(id);
      if (!n.seen) {
        n.seen = true;
        if (current) { n.x = PW / 2 + (Math.random() - 0.5) * 80; n.y = PH / 2 + (Math.random() - 0.5) * 80; }
      }
    });

    links = er.edges.map(e => ({ key: pairKey(e.a, e.b), source: e.a, target: e.b, c: e.c }));
    neighbours = new Map(active.map(id => [id, new Set()]));
    links.forEach(l => { neighbours.get(l.source).add(l.target); neighbours.get(l.target).add(l.source); });

    current = { s, m, er, active, nAct, end: d.window(i).end };

    const simNodes = active.map(id => nodes.get(id));
    sim.nodes(simNodes);
    sim.force('link').links(links);        // replaces source/target ids with node objects
    sim.force('collide').radius(n => n.r + 13);

    const key = s.mode + '|' + s.windowIndex + '|' + s.threshold + '|' + s.matchRawEdges;
    if (key !== lastKey) {
      // Small alpha keeps the layout stable between windows; first draw settles fully
      const first = !lastKey;
      lastKey = key;
      if (first) { for (let k = 0; k < 300; k++) sim.tick(); }
      sim.alpha(first ? 0.1 : (s.playing ? 0.18 : 0.3)).restart();
    }

    drawLinks();
    drawNodes(simNodes);
    drawShelf(d.bankIds().filter(id => !activeSet.has(id)));

    emptyMsg.text(links.length ? ''
      : 'No pairs at or above threshold ' + er.threshold.toFixed(3) + ' — lower the threshold');
    svg.selectAll('.legend-edges line').attr('stroke', ui.COLORS[s.mode]);
    svg.attr('aria-label', 'Co-movement network, ' + s.mode + ' mode, window ending ' + current.end +
      ', ' + links.length + ' edges among ' + nAct + ' banks');
    ticked();
  }

  function drawLinks() {
    const sel = linkG.selectAll('g.link').data(links, l => l.key);
    sel.exit().remove();
    const enter = sel.enter().append('g').attr('class', 'link');
    enter.append('line').attr('class', 'vis').attr('stroke-linecap', 'round');
    enter.append('line').attr('class', 'hit')
      .attr('stroke', 'transparent').attr('stroke-width', 9).style('cursor', 'pointer')
      .on('mousemove', (ev, l) => {
        const a = idOf(l.source), b = idOf(l.target);
        ui.showTip(ev, '<b>' + a + ' – ' + b + '</b><br>ρ = ' + l.c.toFixed(3) +
          ' (' + current.s.mode + ')<br><span style="opacity:.8">click to select pair</span>');
      })
      .on('mouseleave', ui.hideTip)
      .on('click', (ev, l) => {
        ev.stopPropagation();
        const s = state().get();
        state().set({ selectedPair: s.selectedPair === l.key ? null : l.key }, 'network');
      });
    const all = enter.merge(sel);
    // select() propagates the (possibly new) link datum from <g> to both lines
    all.select('.vis').attr('stroke-width', l => wScale(l.c));
    all.select('.hit');
  }

  function drawNodes(simNodes) {
    const sel = nodeG.selectAll('g.node').data(simNodes, n => n.id);
    sel.exit().remove();
    const enter = sel.enter().append('g').attr('class', 'node')
      .attr('tabindex', 0).attr('role', 'button')
      .style('cursor', 'pointer')
      .on('mouseenter', (ev, n) => { hoverId = n.id; restyle(); })
      .on('mousemove', (ev, n) => ui.showTip(ev, tipHtml(n)))
      .on('mouseleave', () => { hoverId = null; ui.hideTip(); restyle(); })
      .on('click', (ev, n) => { ev.stopPropagation(); pick(n.id); })
      .on('keydown', (ev, n) => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(n.id); }
      })
      .call(d3.drag()
        .on('start', (ev, n) => {
          if (!ev.active) sim.alphaTarget(0.25).restart();
          n.fx = n.x; n.fy = n.y;
          ui.hideTip();
        })
        .on('drag', (ev, n) => { n.fx = ev.x; n.fy = ev.y; })
        .on('end', (ev, n) => {
          if (!ev.active) sim.alphaTarget(0);
          n.fx = null; n.fy = null;
        }));
    enter.append('circle').attr('class', 'halo').attr('fill', 'none');
    enter.append('circle').attr('class', 'dot');
    enter.append('text').attr('class', 'lbl')
      .attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 600)
      .attr('stroke', '#ffffff').attr('stroke-width', 3).attr('stroke-linejoin', 'round')
      .attr('paint-order', 'stroke').style('pointer-events', 'none')
      .text(n => n.id);

    const all = enter.merge(sel);
    all.attr('aria-label', n => n.id + ', ' + n.group + ', PageRank ' + (n.pr * 100).toFixed(1) + '%');
    all.select('.dot').transition().duration(current.s.playing ? 200 : 350)
      .attr('r', n => n.r);
    all.select('.halo').attr('r', n => n.r + 4);
    all.select('.lbl').attr('dy', n => n.r + 12);
  }

  function drawShelf(ids) {
    const sel = shelfG.selectAll('g.na').data(ids, id => id);
    sel.exit().remove();
    const enter = sel.enter().append('g').attr('class', 'na')
      .on('mousemove', (ev, id) => ui.showTip(ev, '<b>' + id + '</b><br>N/A – no data in this window'))
      .on('mouseleave', ui.hideTip);
    enter.append('circle').attr('r', 7).attr('fill', NULL_FILL)
      .attr('stroke', NULL_STROKE).attr('stroke-dasharray', '2 2');
    enter.append('text').attr('x', 11).attr('y', 4).attr('font-size', 11).attr('fill', MUTED)
      .text(id => id);
    enter.merge(sel).attr('transform', (id, k) => 'translate(' + (k * 62) + ',0)');
    shelfG.selectAll('text.none').data(ids.length ? [] : [0]).join('text')
      .attr('class', 'none').attr('font-size', 11).attr('fill', MUTED).attr('y', 4)
      .text('none – all 19 banks have data');
  }

  function ticked() {
    const xMin = PAD, xMax = PW - PAD, yMin = PAD, yMax = PH - PAD - 10;
    sim.nodes().forEach(n => {
      n.x = Math.max(xMin, Math.min(xMax, n.x));
      n.y = Math.max(yMin, Math.min(yMax, n.y));
    });
    linkG.selectAll('g.link line')
      .attr('x1', l => l.source.x).attr('y1', l => l.source.y)
      .attr('x2', l => l.target.x).attr('y2', l => l.target.y);
    nodeG.selectAll('g.node').attr('transform', n => 'translate(' + n.x + ',' + n.y + ')');
  }

  /* ---------- selection / highlight ---------- */

  function restyle() {
    if (!current) return;
    const s = current.s = state().get();
    const focus = hoverId || (s.selectedBank && neighbours.has(s.selectedBank) ? s.selectedBank : null);
    const nb = focus ? neighbours.get(focus) : null;
    const pair = s.selectedPair;
    const modeColor = ui.COLORS[s.mode];

    linkG.selectAll('g.link .vis')
      .attr('stroke', l => l.key === pair ? SELECT : modeColor)
      .attr('stroke-opacity', l => {
        if (l.key === pair) return 1;
        if (!focus) return 0.42;
        return (idOf(l.source) === focus || idOf(l.target) === focus) ? 0.85 : 0.05;
      })
      .attr('stroke-width', l => wScale(l.c) + (l.key === pair ? 1.5 : 0));

    const pairIds = pair ? pair.split('|') : [];
    nodeG.selectAll('g.node').each(function (n) {
      const g = d3.select(this);
      const isFocus = n.id === focus;
      const isSel = n.id === s.selectedBank || pairIds.includes(n.id);
      const near = !focus || isFocus || nb.has(n.id);
      const base = ui.GROUP_COLORS[n.group] || NULL_FILL;
      g.select('.dot')   // faded = tint toward white (opaque, so edges don't show through)
        .attr('fill', near ? base : d3.interpolateRgb(base, '#ffffff')(0.78))
        .attr('stroke', isSel ? SELECT : '#ffffff')
        .attr('stroke-width', isSel ? 3 : 1.5);
      g.select('.halo')
        .attr('stroke', SELECT).attr('stroke-width', 1.5).attr('stroke-dasharray', '3 2')
        .attr('opacity', n.id === s.selectedBank ? 0.9 : 0);
      g.select('.lbl')
        .attr('fill', isSel ? SELECT : INK)
        .attr('opacity', near ? 1 : 0.3);
      g.attr('aria-pressed', String(n.id === s.selectedBank));
    });
  }

  /* Draw the selected bank and its neighbours on top of the dense core. Only on a
   * selection change: re-inserting the node under the pointer on hover would fire
   * mouseenter again and swallow the click. */
  function raiseSelection(s) {
    const id = s.selectedBank;
    if (!id || !neighbours.has(id)) return;
    const nb = neighbours.get(id);
    nodeG.selectAll('g.node').filter(n => nb.has(n.id)).raise();
    nodeG.selectAll('g.node').filter(n => n.id === id).raise();
  }

  function pick(id) {
    const s = state().get();
    state().set({ selectedBank: s.selectedBank === id ? null : id }, 'network');
  }

  function tipHtml(n) {
    const base = current.nAct ? 1 / current.nAct : 0;
    return '<b>' + n.id + '</b> · ' + (n.group === 'state' ? 'State-owned' : 'Private') +
      '<br>PageRank ' + (n.pr * 100).toFixed(2) + '% (' + (base ? (n.pr / base).toFixed(2) : '—') +
      '× baseline) · ' + n.tier +
      '<br>Degree ' + n.degree + ' · strength ' + n.strength.toFixed(2);
  }

  function renderDetail() {
    if (!detailEl || !current) return;
    const s = current.s;
    const id = s.selectedBank;
    const cap = 'Window ending <b>' + current.end + '</b> · ' +
      (s.mode === 'raw' ? 'Raw' : 'Residual') + ' · threshold ' + current.er.threshold.toFixed(3) +
      ' · ' + links.length + ' edges · PageRank from ' +
      (current.m.source === 'centrality.json' ? 'centrality.json (verified)' : 'browser (off-grid threshold)');
    if (!id) {
      detailEl.innerHTML = '<span class="net-cap">' + cap + '</span>' +
        '<span class="muted"> — select a bank to see its links.</span>';
      return;
    }
    const n = nodes.get(id);
    if (!n || !n.active) {
      detailEl.innerHTML = '<span class="net-cap">' + cap + '</span><br><b>' + id +
        '</b>: N/A – no data in this window.';
      return;
    }
    const linked = links
      .filter(l => idOf(l.source) === id || idOf(l.target) === id)
      .map(l => ({ other: idOf(l.source) === id ? idOf(l.target) : idOf(l.source), c: l.c }))
      .sort((a, b) => b.c - a.c);
    const top = linked.slice(0, 6).map(x =>
      '<span class="net-chip" data-bank="' + x.other + '">' + x.other + ' ' + x.c.toFixed(2) + '</span>').join(' ');
    detailEl.innerHTML = '<span class="net-cap">' + cap + '</span><br>' +
      '<b class="net-sel">' + id + '</b> · ' + (n.group === 'state' ? 'State-owned' : 'Private') +
      ' · <b>' + n.tier + '</b> · PageRank ' + (n.pr * 100).toFixed(1) + '% · degree ' + n.degree +
      ' · strength ' + n.strength.toFixed(2) + '<br>' +
      (linked.length ? 'Strongest links: ' + top + (linked.length > 6 ? ' <span class="muted">+' +
        (linked.length - 6) + ' more</span>' : '')
        : '<span class="muted">No links at this threshold (isolated).</span>');
    detailEl.querySelectorAll('.net-chip').forEach(ch =>
      ch.addEventListener('click', () => pick(ch.dataset.bank)));
  }

  /* ---------- toolbar actions ---------- */

  function resetZoom() {
    svg.transition().duration(400).call(zoom.transform, d3.zoomIdentity);
  }

  function relayout() {
    const banks = data().banks();
    banks.forEach((b, k) => {
      const n = nodes.get(b.id), a = 2 * Math.PI * k / banks.length;
      n.x = PW / 2 + 170 * Math.cos(a); n.y = PH / 2 + 170 * Math.sin(a);
    });
    sim.alpha(1).restart();
  }

  function exportPNG() {
    const s = state().get();
    const clone = svg.node().cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', W); clone.setAttribute('height', H + 28);
    clone.setAttribute('viewBox', '0 -28 ' + W + ' ' + (H + 28));
    const NS = 'http://www.w3.org/2000/svg';
    const bg = document.createElementNS(NS, 'rect');
    bg.setAttribute('x', 0); bg.setAttribute('y', -28);
    bg.setAttribute('width', W); bg.setAttribute('height', H + 28); bg.setAttribute('fill', '#fff');
    clone.insertBefore(bg, clone.firstChild);
    const cap = document.createElementNS(NS, 'text');
    cap.setAttribute('x', 8); cap.setAttribute('y', -10);
    cap.setAttribute('font-size', 12); cap.setAttribute('fill', INK);
    cap.textContent = 'Bank co-movement network · ' + s.mode + ' · window ending ' + current.end +
      ' · threshold ' + current.er.threshold.toFixed(3) + ' · ' + links.length + ' edges';
    clone.appendChild(cap);

    const src = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    img.onload = () => {
      const k = 2, canvas = document.createElement('canvas');
      canvas.width = W * k; canvas.height = (H + 28) * k;
      const ctx = canvas.getContext('2d');
      ctx.scale(k, k);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'network_' + s.mode + '_' + current.end + '.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
  }

  return { init, update };
})();
