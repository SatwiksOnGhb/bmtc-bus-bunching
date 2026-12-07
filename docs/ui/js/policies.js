// Screen 4: Policy Comparison.
import { POLICY, ROUTES, SCENARIOS, el, cssVar, fmtCV, fmtPct, fmtSec, minTip, fmtOr, routeLabel, scenarioLabel, policiesPresent, allRows } from './util.js';
import { loadRuns } from './data.js';
import { track, theme, axis, chartCard, legend } from './charts.js';

const KPI = [
  { key: 'headway_cv',            title: 'Headway CV by route',          sub: 'Lower is more even. Bars are means; whiskers are ±1 SD; dots are the 8 seeds. MAPPO bars come from 3 separate test seeds and show no whiskers.', fmt: fmtCV,  ytitle: 'Headway CV (unitless)' },
  { key: 'bunched',               title: 'Bunched arrivals by route',    sub: 'Share of stop arrivals closer than the chosen fraction of the scheduled gap.',        fmt: fmtPct, ytitle: 'Bunched arrivals (%)' },
  { key: 'mean_passenger_wait_s', title: 'Mean passenger wait by route', sub: 'Seconds a passenger waits at the stop.',                                              fmt: fmtSec, ytitle: 'Wait (seconds)' },
  { key: 'mean_trip_time_s',      title: 'Mean trip time by route',      sub: 'Seconds from first to last stop. Holding adds time.',                                  fmt: fmtSec, ytitle: 'Trip time (seconds)' },
];

const dotsPlugin = {
  id: 'whiskersDots',
  afterDatasetsDraw(c) {
    const { ctx } = c, t = theme(), y = c.scales.y;
    c.data.datasets.forEach((ds, di) => {
      const meta = c.getDatasetMeta(di);
      meta.data.forEach((bar, i) => {
        const ex = ds.extra && ds.extra[i]; if (!ex) return;
        ctx.save();
        const x = bar.x, w = bar.width;
        (ex.runs || []).forEach((r, k, arr) => {
          const dx = ((arr.length > 1 ? k / (arr.length - 1) : 0.5) - 0.5) * w * 0.7;
          ctx.beginPath(); ctx.arc(x + dx, y.getPixelForValue(r), 2.6, 0, 6.283);
          ctx.fillStyle = t.card; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = t.text; ctx.stroke();
        });
        if (ex.sd != null && ds.data[i] != null) {
          const v = ds.data[i], y1 = y.getPixelForValue(v + ex.sd), y2 = y.getPixelForValue(Math.max(0, v - ex.sd));
          ctx.strokeStyle = t.text; ctx.lineWidth = 1.6; ctx.beginPath();
          ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.moveTo(x - 5, y1); ctx.lineTo(x + 5, y1); ctx.moveTo(x - 5, y2); ctx.lineTo(x + 5, y2); ctx.stroke();
        }
        ctx.restore();
      });
    });
  },
};

function kpiKey(k, mode) { return k === 'bunched' ? (mode === 'r20' ? 'bunched_arrivals_pct' : 'bunched_pct_r50') : k; }

function barChart(kpi, mode, cond, rows, runs, pols) {
  const key = kpiKey(kpi.key, mode);
  const canvas = el('canvas', { role: 'img', 'aria-label': kpi.title + ', ' + scenarioLabel(cond) });
  const t = theme();
  const datasets = pols.map(p => ({
    label: p.label, backgroundColor: p.hex, borderRadius: 3,
    data: ROUTES.map(r => { const row = rows.find(x => x.route === r.id && x.condition === cond && x.policy === p.id); return row ? row[key] : null; }),
    extra: ROUTES.map(r => {
      const row = rows.find(x => x.route === r.id && x.condition === cond && x.policy === p.id);
      if (!row) return null;
      return { sd: row[key + '_sd'] ?? null, runs: runs.filter(q => q.route === r.id && q.condition === cond && q.policy === p.id).map(q => q[key]) };
    }),
  }));
  const chart = new Chart(canvas, {
    type: 'bar', data: { labels: ROUTES.map(r => r.label), datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => {
        const ex = c.dataset.extra[c.dataIndex], v = c.parsed.y;
        return `${c.dataset.label}: ${kpi.fmt(v)}${kpi.fmt === fmtSec ? minTip(v) : ''}${ex && ex.sd != null ? ' ± ' + kpi.fmt(ex.sd) : ''}`; } } } },
      scales: { x: { ticks: { color: t.text, font: { size: 12 } }, grid: { display: false } }, y: axis(kpi.ytitle, { beginAtZero: true }) },
    },
    plugins: [dotsPlugin],
  });
  track(chart);
  return chartCard(kpi.title, kpi.sub, canvas, 'data/kpi_summary.json, data/kpi_runs.csv', 270);
}

function scatterCard(cond, rows, pols) {
  const canvas = el('canvas', { role: 'img', 'aria-label': 'Trade-off between extra trip time and headway CV' });
  const shapes = { '375d': 'circle', '378': 'rect', '401m': 'triangle' };
  const symOf = { '375d': '●', '378': '■', '401m': '▲' };
  const pts = [];
  ROUTES.forEach(r => pols.forEach(p => {
    const row = rows.find(x => x.route === r.id && x.condition === cond && x.policy === p.id);
    if (row && row.extra_trip_min_vs_no_control != null && row.headway_cv != null) pts.push({ r, p, x: row.extra_trip_min_vs_no_control, y: row.headway_cv });
  }));
  const holding = pts.filter(q => q.p.id !== 'no_control' && !q.p.id.includes('mappo') && q.p.id !== 'ippo');
  const zone = holding.length ? { x: Math.min(...holding.map(q => q.x)), y: Math.min(...holding.map(q => q.y)) } : null;
  const zonePlugin = {
    id: 'zone',
    afterDatasetsDraw(c) {
      if (!zone) return;
      const { ctx, scales: { x, y } } = c, t = theme();
      const x0 = x.getPixelForValue(x.min), x1 = x.getPixelForValue(zone.x), y0 = y.getPixelForValue(y.min), y1 = y.getPixelForValue(zone.y);
      ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = t.muted; ctx.lineWidth = 1.5; ctx.strokeRect(x0, y1, x1 - x0, y0 - y1);
      ctx.setLineDash([]); ctx.fillStyle = t.muted; ctx.font = '12px Inter, system-ui, sans-serif'; ctx.textBaseline = 'bottom';
      ctx.fillText('target for the learned controller, not a result', x0 + 6, y0 - 6); ctx.restore();
    },
  };
  const t = theme();
  const chart = new Chart(canvas, {
    type: 'scatter',
    data: { datasets: ROUTES.map(r => ({
      label: r.label, pointStyle: shapes[r.id], pointRadius: 8, pointHoverRadius: 10, borderWidth: 1.5, borderColor: t.card,
      data: pts.filter(q => q.r.id === r.id).map(q => ({ x: q.x, y: q.y, p: q.p })),
      backgroundColor: pts.filter(q => q.r.id === r.id).map(q => q.p.hex),
    })) },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => { const d = c.raw; return `${c.dataset.label}, ${d.p.label}: +${d.x.toFixed(1)} min trip, CV ${fmtCV(d.y)}`; } } } },
      scales: { x: axis('Extra trip time vs No control (minutes)', { min: 0 }), y: axis('Headway CV (unitless)', { min: 0 }) },
    },
    plugins: [zonePlugin],
  });
  track(chart);
  const card = chartCard('Regularity costs trip time', `One point per policy and route, ${scenarioLabel(cond)}. Lower-left is better on both axes.`, canvas, 'data/kpi_summary.json', 320);
  const lg = el('div', { class: 'legend' });
  lg.append(legend(pols.map(p => ({ label: p.label, color: p.color, sym: '●' }))), legend(ROUTES.map(r => ({ label: r.label, sym: symOf[r.id] }))));
  card.insertBefore(lg, card.querySelector('.chartbox'));
  card.querySelector('.cap').textContent += '. The dashed box is the region no rule-based policy reaches: faster than the quickest holding policy and more even than the most even one. MAPPO is not plotted here, because its trip-time cost was measured on a separate seed set.';
  return card;
}

function heatmap(state, rows, pols) {
  const cells = []; rows.forEach(r => { if (r.headway_cv != null) cells.push(r.headway_cv); });
  const lo = Math.min(...cells), hi = Math.max(...cells);
  const head = el('tr', {}, el('th', { scope: 'col' }, 'Policy'));
  ROUTES.forEach(r => SCENARIOS.forEach(s => head.append(el('th', { scope: 'col', class: (r.id === state.route && s.id === state.cond) ? 'sel' : '' }, el('div', {}, r.label), el('div', { class: 'thsub' }, s.label)))));
  const body = pols.map(p => {
    const tr = el('tr', {}, el('th', { scope: 'row' }, el('span', { class: 'sym', style: `color:${p.color}`, 'aria-hidden': 'true' }, p.sym + ' '), p.label));
    ROUTES.forEach(r => SCENARIOS.forEach(s => {
      const row = rows.find(x => x.route === r.id && x.condition === s.id && x.policy === p.id);
      const v = row ? row.headway_cv : null;
      const a = v == null ? 0 : 0.08 + 0.62 * ((v - lo) / (hi - lo || 1));
      tr.append(el('td', { class: (r.id === state.route && s.id === state.cond) ? 'sel' : '', style: `background:color-mix(in srgb, var(--accent) ${Math.round(a * 100)}%, var(--card))` }, fmtOr(v, fmtCV)));
    }));
    return tr;
  });
  return el('div', { class: 'card', style: 'margin-bottom:16px' }, el('h2', {}, 'Which scenario hurts which policy'),
    el('p', { class: 'sub' }, `Headway CV for every policy, route and scenario. Darker means less even. The outlined column is your current selection.`),
    el('div', { style: 'overflow-x:auto' }, el('table', { class: 'tbl heat' }, el('thead', {}, head), el('tbody', {}, body))),
    el('div', { class: 'cap' }, 'Source: data/kpi_summary.json'));
}

const COLS = [
  { k: 'route', t: 'Route', f: (v) => routeLabel(v), s: true }, { k: 'condition', t: 'Scenario', f: v => scenarioLabel(v), s: true }, { k: 'policy', t: 'Policy', f: v => POLICY[v].label, s: true },
  { k: 'headway_cv', t: 'Headway CV', f: fmtCV }, { k: 'bunched_arrivals_pct', t: 'Bunched < 20%', f: fmtPct }, { k: 'bunched_pct_r50', t: 'Bunched < 50%', f: fmtPct },
  { k: 'mean_passenger_wait_s', t: 'Mean wait', f: fmtSec, sec: true }, { k: 'mean_trip_time_s', t: 'Mean trip time', f: fmtSec, sec: true }, { k: 'mean_hold_s', t: 'Mean hold', f: fmtSec, sec: true },
  { k: 'extra_trip_min_vs_no_control', t: 'Extra trip (min)', f: v => v.toFixed(1) }, { k: 'cv_reduction_pct_vs_no_control', t: 'CV reduction', f: fmtPct },
];
function tableCard(state, rows, pols) {
  let sort = { k: 'headway_cv', dir: 1 }, all = false;
  const wrap = el('div', { class: 'card', style: 'margin-bottom:16px' });
  const polOrder = Object.fromEntries(pols.map((p, i) => [p.id, i]));
  function view() {
    const data = rows.filter(r => all || (r.route === state.route && r.condition === state.cond));
    const val = r => (sort.k === 'policy' ? polOrder[r.policy] : r[sort.k]);
    data.sort((a, b) => { const x = val(a), y = val(b); if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; });
    return data;
  }
  function draw() {
    const data = view();
    const head = el('tr', {}, COLS.map(c => el('th', { scope: 'col', 'aria-sort': sort.k === c.k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none' },
      el('button', { class: 'thbtn', type: 'button', onclick: () => { sort = { k: c.k, dir: sort.k === c.k ? -sort.dir : 1 }; draw(); } }, c.t + (sort.k === c.k ? (sort.dir === 1 ? ' ▲' : ' ▼') : '')))));
    const body = data.map(r => el('tr', {}, COLS.map(c => el('td', { title: c.sec && r[c.k] != null ? fmtSec(r[c.k]) + minTip(r[c.k]) : '' }, fmtOr(r[c.k], c.f)))));
    wrap.replaceChildren(
      el('h2', {}, 'Numbers behind the charts'),
      el('p', { class: 'sub' }, 'Click a column heading to sort. Means over 8 seeds for the rule-based policies and over 3 test seeds for MAPPO.'),
      el('div', { class: 'row-actions' },
        el('label', { class: 'check' }, el('input', { type: 'checkbox', ...(all ? { checked: '' } : {}), onchange: e => { all = e.target.checked; draw(); } }), ' Show all routes and scenarios'),
        el('button', { class: 'btn', type: 'button', onclick: () => download(data) }, 'Download CSV')),
      el('div', { style: 'overflow-x:auto' }, el('table', { class: 'tbl' }, el('thead', {}, head), el('tbody', {}, body))),
      el('div', { class: 'cap' }, 'Source: data/kpi_summary.json'));
  }
  function download(data) {
    const esc = v => (v == null ? '' : String(v));
    const csv = [COLS.map(c => c.k).join(','), ...data.map(r => COLS.map(c => esc(r[c.k])).join(','))].join('\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'bmtc_kpi_selection.csv' });
    document.body.append(a); a.click(); a.remove();
  }
  draw();
  return wrap;
}

export async function renderPolicies(root, state, data) {
  const runs = await loadRuns();
  const pols = policiesPresent(data), rows = allRows(data);
  let mode = 'r20';
  root.append(el('h1', {}, 'Policy Comparison'),
    el('p', { class: 'lede' }, `How the four rule-based holding policies and the learned MAPPO controller compare on ${scenarioLabel(state.cond)}, across all three routes. 401-M (held out) was never used to tune the twin. Rule-based policies use 8 seeds; MAPPO uses 3 separate test seeds, so compare the two groups with care.`));
  const toggle = el('div', { class: 'row-actions' },
    el('span', { class: 'note', style: 'margin:0' }, 'Bunching measure:'),
    el('div', { class: 'seg', role: 'group', 'aria-label': 'Bunching measure' },
      ...[['r20', 'Under 20% of gap'], ['r50', 'Under 50% of gap']].map(([id, label]) => el('button', { type: 'button', class: 'segbtn', 'data-m': id, 'aria-pressed': String(mode === id),
        onclick: () => { mode = id; paintBars(); root.querySelectorAll('.segbtn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === mode))); } }, label))));
  const lg = legend(pols.map(p => ({ label: p.label, color: p.color, sym: p.sym })));
  const barsHost = el('div', { class: 'grid2eq' });
  root.append(lg, toggle, barsHost);
  function paintBars() {
    barsHost.querySelectorAll('canvas').forEach(c => { const ch = Chart.getChart(c); if (ch) ch.destroy(); });
    barsHost.replaceChildren(...KPI.map(k => barChart(k, mode, state.cond, rows, runs, pols)));
  }
  paintBars();
  root.append(el('div', { style: 'height:16px' }), scatterCard(state.cond, rows, pols), el('div', { style: 'height:16px' }), heatmap(state, rows, pols), tableCard(state, rows, pols));
}
