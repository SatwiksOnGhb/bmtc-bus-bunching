// Screen 1: Overview. Every number is computed from kpi_summary.json at runtime.
import { track } from './charts.js';
import { POLICIES, POLICY, el, cssVar, fmtCV, fmtPct, fmtSec, minTip, routeLabel, scenarioLabel } from './util.js';

const KPIS = [
  { key: 'headway_cv',            label: 'Headway CV',                         sub: 'lower = more even gaps',      fmt: fmtCV,  unit: '' },
  { key: 'bunched_arrivals_pct',  label: 'Bunched arrivals (< 20% of gap)',    sub: 'share of stop arrivals',       fmt: fmtPct, unit: 'pp' },
  { key: 'mean_passenger_wait_s', label: 'Mean passenger wait',                sub: 'seconds at the stop',          fmt: fmtSec, unit: 's' },
  { key: 'mean_trip_time_s',      label: 'Mean trip time',                     sub: 'seconds, terminus to terminus', fmt: fmtSec, unit: 's' },
];

function policyChip(id) {
  const p = POLICY[id];
  return el('span', { class: 'chip' }, el('span', { class: 'sym', style: `color:${p.color}`, 'aria-hidden': 'true' }, p.sym), p.label);
}

function signed(kpi, d) {
  const sign = d > 0 ? '+' : d < 0 ? '−' : '';
  const a = Math.abs(d);
  if (kpi.key === 'headway_cv') return sign + a.toFixed(2);
  if (kpi.key === 'bunched_arrivals_pct') return sign + a.toFixed(1) + ' pp';
  return sign + Math.round(a).toLocaleString('en-US') + ' s';
}

function kpiCard(kpi, rows) {
  const nc = rows.find(r => r.policy === 'no_control');
  const best = rows.reduce((b, r) => (r[kpi.key] < b[kpi.key] ? r : b), rows[0]);
  const card = el('div', { class: 'card kpi' });
  card.append(el('div', { class: 'label' }, kpi.label));
  if (best.policy === 'no_control') {
    // Honest case: holding does not improve this KPI here.
    const alt = rows.filter(r => r.policy !== 'no_control').reduce((b, r) => (r[kpi.key] < b[kpi.key] ? r : b));
    const d = alt[kpi.key] - nc[kpi.key];
    card.append(
      el('div', { class: 'big', title: kpi.fmt(nc[kpi.key]) + (kpi.unit === 's' ? minTip(nc[kpi.key]) : '') }, kpi.fmt(nc[kpi.key])),
      el('div', { class: 'row' }, el('span', {}, 'Lowest: '), policyChip('no_control')),
      el('div', { class: 'row' }, el('span', {}, 'No holding policy improves this'), el('span', { class: 'delta flat' }, '')),
      el('div', { class: 'note' }, `Closest: ${POLICY[alt.policy].label} ${kpi.fmt(alt[kpi.key])} (${signed(kpi, d)} vs No control)`),
    );
  } else {
    const d = best[kpi.key] - nc[kpi.key];
    const pctChange = nc[kpi.key] ? (d / nc[kpi.key]) * 100 : 0;
    card.append(
      el('div', { class: 'big', title: kpi.fmt(best[kpi.key]) + (kpi.unit === 's' ? minTip(best[kpi.key]) : '') }, kpi.fmt(best[kpi.key])),
      el('div', { class: 'row' }, el('span', {}, 'Best: '), policyChip(best.policy)),
      el('div', { class: 'row' },
        el('span', { title: kpi.fmt(nc[kpi.key]) + (kpi.unit === 's' ? minTip(nc[kpi.key]) : '') }, 'No control: ' + kpi.fmt(nc[kpi.key])),
        el('span', { class: 'delta better' }, `${signed(kpi, d)} (${pctChange.toFixed(1).replace('-', '−')}%)`)),
    );
  }
  card.append(el('div', { class: 'cap' }, kpi.sub + ' · kpi_summary.json'));
  return card;
}

function loopDiagram() {
  const steps = ['Bus runs late', 'More passengers waiting', 'Longer dwell at stops', 'Falls further behind', 'Following bus catches up'];
  const w = 128, h = 58, gap = 26, x0 = 6, y = 34;
  const parts = steps.map((s, i) => {
    const x = x0 + i * (w + gap);
    const words = s.split(' ');
    const mid = Math.ceil(words.length / 2);
    const l1 = words.slice(0, mid).join(' '), l2 = words.slice(mid).join(' ');
    const rect = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/>`;
    const n = `<circle cx="${x + 14}" cy="${y + 14}" r="9" fill="var(--accent)"/><text x="${x + 14}" y="${y + 18}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${i + 1}</text>`;
    const t = `<text x="${x + w / 2}" y="${y + 33}" text-anchor="middle" font-size="12.5" fill="var(--text)">${l1}</text><text x="${x + w / 2}" y="${y + 49}" text-anchor="middle" font-size="12.5" fill="var(--text)">${l2}</text>`;
    const arrow = i < steps.length - 1
      ? `<path d="M${x + w + 3} ${y + h / 2} H${x + w + gap - 5}" stroke="var(--muted)" stroke-width="1.6" fill="none" marker-end="url(#ah)"/>` : '';
    return rect + n + t + arrow;
  }).join('');
  const total = x0 + steps.length * (w + gap);
  const lastX = x0 + 4 * (w + gap) + w / 2, firstX = x0 + w / 2;
  const loop = `<path d="M${lastX} ${y + h + 4} V${y + h + 28} H${firstX} V${y + h + 6}" stroke="var(--muted)" stroke-width="1.6" stroke-dasharray="5 4" fill="none" marker-end="url(#ah)"/>
    <text x="${(lastX + firstX) / 2}" y="${y + h + 46}" text-anchor="middle" font-size="12.5" fill="var(--muted)">Two buses end up together after a long gap; the cycle repeats</text>`;
  const svg = `<svg viewBox="0 0 ${total - gap + 8} 168" role="img" aria-label="Bunching feedback loop: bus runs late, more passengers waiting, longer dwell, falls further behind, following bus catches up"><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--muted)"/></marker></defs>${parts}${loop}</svg>`;
  return el('div', { class: 'loop', html: svg });
}

function cvChart(canvas, rows) {
  const ordered = POLICIES.map(p => rows.find(r => r.policy === p.id));
  const labels = POLICIES.map(p => `${p.sym} ${p.label}`);
  const text = cssVar('--text'), muted = cssVar('--muted'), grid = cssVar('--grid');
  const whiskers = {
    id: 'sdWhiskers',
    afterDatasetsDraw(c) {
      const { ctx } = c, meta = c.getDatasetMeta(0), y = c.scales.y;
      ctx.save(); ctx.strokeStyle = text; ctx.lineWidth = 1.5;
      meta.data.forEach((bar, i) => {
        const sd = ordered[i].headway_cv_sd, v = ordered[i].headway_cv;
        const y1 = y.getPixelForValue(v + sd), y2 = y.getPixelForValue(Math.max(0, v - sd)), x = bar.x;
        ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2);
        ctx.moveTo(x - 6, y1); ctx.lineTo(x + 6, y1); ctx.moveTo(x - 6, y2); ctx.lineTo(x + 6, y2); ctx.stroke();
      });
      ctx.restore();
    },
  };
  track(new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets: [{ data: ordered.map(r => r.headway_cv), backgroundColor: POLICIES.map(p => p.hex), borderRadius: 4, maxBarThickness: 64 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => { const r = ordered[ctx.dataIndex]; return `CV ${fmtCV(r.headway_cv)} ± ${fmtCV(r.headway_cv_sd)} (SD over ${r.n_runs} seeds)`; } } },
      },
      scales: {
        x: { ticks: { color: text, font: { size: 13 } }, grid: { display: false } },
        y: { beginAtZero: true, title: { display: true, text: 'Headway CV (unitless)', color: muted, font: { size: 12 } }, ticks: { color: muted, font: { size: 12 } }, grid: { color: grid } },
      },
    },
    plugins: [whiskers],
  }));
}

export function renderOverview(root, state, data) {
  const rows = data.kpiSummary.filter(r => r.route === state.route && r.condition === state.cond);
  const rl = routeLabel(state.route), sl = scenarioLabel(state.cond);
  root.append(
    el('h1', {}, 'Overview'),
    el('p', { class: 'lede' }, 'Bus bunching happens when a late bus meets more waiting passengers, dwells longer and falls further behind, so the next bus catches up and two buses arrive together after a long gap. Below: ',
      el('strong', {}, rl), ' · ', el('strong', {}, sl), '. Each card compares No control with the best policy for that measure.'),
  );
  if (rows.length !== 4) {
    root.append(el('div', { class: 'card err' }, el('h2', {}, 'Data problem'), el('p', {}, `kpi_summary.json has ${rows.length} rows for ${rl} / ${sl}; expected 4 (one per policy).`)));
    return;
  }
  const g = el('div', { class: 'grid4' });
  KPIS.forEach(k => g.append(kpiCard(k, rows)));
  root.append(g);

  const canvas = el('canvas', { role: 'img', 'aria-label': `Headway CV by holding policy for ${rl}, ${sl}` });
  const chartCard = el('div', { class: 'card' },
    el('h2', {}, 'Holding policies make gaps more even'),
    el('p', { class: 'sub' }, `Headway CV by policy, ${rl}, ${sl}. Whiskers show ±1 SD over ${rows[0].n_runs} seeds.`),
    el('div', { class: 'chartbox' }, canvas),
    el('div', { class: 'cap' }, 'Source: data/kpi_summary.json'));
  const loopCard = el('div', { class: 'card' },
    el('h2', {}, 'Why buses bunch'),
    el('p', { class: 'sub' }, 'The feedback loop the holding policies try to break.'),
    loopDiagram(),
    el('div', { class: 'note' }, 'Holding at stops spaces buses out; the cost is extra trip time for passengers on board.'));
  loopCard.style.marginBottom = '16px';
  root.append(loopCard, chartCard);
  chartCard.style.marginBottom = '16px';
  cvChart(canvas, rows);

  root.append(policyTable(rows, rl, sl));
  root.append(el('h2', { style: 'font-size:15px;margin:4px 0 10px' }, 'Project status'),
    el('div', { class: 'status' },
      statusCard('Part 1 · Data and baselines', 'Done', 'done', 'Cleaned timetable and GPS speeds, bunching labels, rule-based policies.'),
      statusCard('Part 2 · Digital twin and dashboard', 'Done', 'done', 'Calibrated SUMO twin, labelled dataset, baseline experiments, dashboard.'),
      statusCard('Part 3 · Predictor and MAPPO', 'Done', 'done', 'Bunching predictors, MAPPO holding controller, ablations and IPPO, evaluated on test seeds 101 to 103. See Learned Controllers.')));
}
function policyTable(rows, rl, sl) {
  const head = ['Policy', 'Headway CV', 'Bunched < 20%', 'Bunched < 50%', 'Mean wait', 'Mean trip time', 'Mean hold'];
  const tbody = POLICIES.map(p => {
    const r = rows.find(x => x.policy === p.id);
    const cell = (v, f, isSec) => el('td', { title: isSec ? f(v) + minTip(v) : f(v) }, f(v));
    return el('tr', {},
      el('td', {}, el('span', { class: 'sym', style: `color:${p.color}`, 'aria-hidden': 'true' }, p.sym + ' '), p.label),
      cell(r.headway_cv, fmtCV), cell(r.bunched_arrivals_pct, fmtPct), cell(r.bunched_pct_r50, fmtPct),
      cell(r.mean_passenger_wait_s, fmtSec, true), cell(r.mean_trip_time_s, fmtSec, true), cell(r.mean_hold_s, fmtSec, true));
  });
  return el('div', { class: 'card', style: 'margin-bottom:16px' },
    el('h2', {}, 'All four policies'),
    el('p', { class: 'sub' }, `${rl}, ${sl}. Means over ${rows[0].n_runs} seeds. Hover a time for its minute equivalent.`),
    el('div', { style: 'overflow-x:auto' }, el('table', { class: 'tbl' }, el('thead', {}, el('tr', {}, head.map(h => el('th', { scope: 'col' }, h)))), el('tbody', {}, tbody))),
    el('div', { class: 'cap' }, 'Source: data/kpi_summary.json'));
}
function statusCard(title, pill, cls, text) {
  return el('div', { class: 'card' }, el('span', { class: `pill ${cls}` }, pill), el('h2', { style: 'margin-top:8px' }, title), el('div', { class: 'note', style: 'margin:0' }, text));
}

