// Screen 6: Simulation Validation.
import { el, fmtSec, minTip, routeLabel } from './util.js';
import { loadGpsHourly, loadGpsQuality } from './data.js';
import { track, theme, axis, chartCard } from './charts.js';

function pipeline() {
  const box = (x, y, w, h, l1, l2, strong) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${strong ? 'var(--accent-soft)' : 'var(--card)'}" stroke="${strong ? 'var(--accent)' : 'var(--border)'}" stroke-width="${strong ? 2 : 1.3}"/><text x="${x + w / 2}" y="${y + h / 2 - (l2 ? 4 : -4)}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--text)">${l1}</text>${l2 ? `<text x="${x + w / 2}" y="${y + h / 2 + 13}" text-anchor="middle" font-size="12" fill="var(--muted)">${l2}</text>` : ''}`;
  const ar = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="var(--muted)" stroke-width="1.5" fill="none" marker-end="url(#pa)"/>`;
  const body = box(10, 20, 190, 50, 'GTFS timetable', '16 Nov 2026') + box(10, 100, 190, 50, 'OpenStreetMap roads', 'June 2026') + box(10, 180, 190, 50, 'BMTC GPS speeds', '1 Aug 2019')
    + box(300, 90, 190, 70, 'Calibrated SUMO twin', 'speed factor 2.35, tuned on 375-D', true)
    + box(600, 8, 190, 50, 'RL environment', 'BMTCHoldingEnv') + box(600, 78, 190, 50, 'Labelled dataset', '983,544 stop arrivals') + box(600, 148, 190, 50, 'KPI tables and figures', '288 baseline runs') + box(600, 218, 190, 50, 'Dashboard', 'Streamlit, live runs')
    + [45, 125, 205].map(y => ar(200, y, 300, 125)).join('') + [33, 103, 173, 243].map(y => ar(490, 125, 600, y)).join('');
  return el('div', { class: 'loop', html: `<svg viewBox="0 0 800 280" role="img" aria-label="Pipeline: GTFS timetable, OpenStreetMap roads and GPS speeds feed the calibrated SUMO twin, which produces the RL environment, labelled dataset, KPI tables and dashboard"><defs><marker id="pa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--muted)"/></marker></defs>${body}</svg>` });
}

export async function renderValidation(root, state, data) {
  const [gps, q] = await Promise.all([loadGpsHourly(), loadGpsQuality()]);
  const t = theme(), v = data.validation;
  root.append(el('h1', {}, 'Simulation Validation'),
    el('p', { class: 'lede' }, 'Does the simulated trip time match the published timetable? One road-speed factor was tuned on 375-D only; the other two routes test how well it carries over.'));

  const canvas = el('canvas', { role: 'img', 'aria-label': 'Simulated versus timetable trip time per route' });
  track(new Chart(canvas, { type: 'bar',
    data: { labels: v.map(r => r.route), datasets: [
      { label: 'Simulated (no control)', data: v.map(r => r.simulated_trip_s), backgroundColor: cssAccent(), borderRadius: 3 },
      { label: 'Timetable', data: v.map(r => r.timetable_trip_s), backgroundColor: t.muted, borderRadius: 3 }] },
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: true, labels: { color: t.text, font: { size: 12 } } }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmtSec(c.parsed.y)}${minTip(c.parsed.y)}` } } },
      scales: { x: { ticks: { color: t.text, font: { size: 12 } }, grid: { display: false } }, y: axis('Trip time (seconds)', { beginAtZero: true }) } } }));
  const badges = el('div', { class: 'badges' }, v.map(r => el('div', { class: 'badge' + (Math.abs(r.difference_pct) > 10 ? ' warn' : '') },
    el('div', { class: 'label' }, r.route), el('div', { class: 'big' }, (r.difference_pct > 0 ? '+' : r.difference_pct < 0 ? '−' : '') + Math.abs(r.difference_pct).toFixed(1) + '%'),
    el('div', { class: 'cap' }, `${fmtSec(r.simulated_trip_s)} simulated vs ${fmtSec(r.timetable_trip_s)} timetable`))));
  const card = chartCard('The twin matches the timetable on the tuning route, less well on the held-out one', 'Simulated trip time with no control against the timetable trip time, per route.', canvas, 'data/validation.json', 300);
  card.append(badges);
  root.append(card, el('div', { class: 'card callout', style: 'margin:16px 0' },
    el('h2', {}, 'Read this before trusting the numbers'),
    el('p', { style: 'margin:0' }, 'A single road-speed factor of 2.35 was tuned on 375-D only. 378 lands within 1% of its timetable. 401-M (held out) simulates 13.0% faster than its timetable, so results for it carry more uncertainty.')));

  // GPS speeds
  const routes = [...new Set(gps.map(r => r.route))];
  const want = routeLabel(state.route).replace(' (held out)', '');
  const sel = routes.includes(want) ? want : null;
  const nice = r => (r === '401-M' ? '401-M (held out)' : r);
  const show = sel ? [sel] : routes;
  const cols = ['#2f6fdd', '#c4560e', '#2a8a5a', '#8E6BBF'];
  const gc = el('canvas', { role: 'img', 'aria-label': 'Median GPS bus speed by hour' });
  const ds = [];
  show.forEach((rt, i) => {
    const rows = gps.filter(r => r.route === rt).sort((a, b) => a.hour_ist - b.hour_ist);
    const c = cols[i % cols.length];
    ds.push({ label: `${nice(rt)} p25`, data: rows.map(r => ({ x: r.hour_ist, y: r.p25_speed_kmh })), borderWidth: 0, pointRadius: 0, fill: false, borderColor: c });
    ds.push({ label: `${nice(rt)} p25–p75`, data: rows.map(r => ({ x: r.hour_ist, y: r.p75_speed_kmh })), borderWidth: 0, pointRadius: 0, fill: '-1', backgroundColor: c + '33', borderColor: c });
    ds.push({ label: `${nice(rt)} median`, data: rows.map(r => ({ x: r.hour_ist, y: r.median_speed_kmh, n: r.samples, b: r.unique_buses })), borderColor: c, backgroundColor: c, borderWidth: 2.5, pointRadius: 4, pointStyle: 'circle' });
  });
  track(new Chart(gc, { type: 'line', data: { datasets: ds }, options: { responsive: true, maintainAspectRatio: false, parsing: false,
    plugins: { legend: { labels: { color: t.text, font: { size: 12 }, filter: i => i.text.includes('median') || i.text.includes('p25–p75') } },
      tooltip: { filter: i => i.dataset.label.includes('median'), callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y.toFixed(1)} km/h (${c.raw.n.toLocaleString('en-US')} samples, ${c.raw.b} buses)` } } },
    scales: { x: axis('Hour of day (IST), 1 Aug 2019', { type: 'linear', ticks: { stepSize: 1, color: t.muted, font: { size: 12 }, callback: x => String(x).padStart(2, '0') + ':00' } }), y: axis('Bus speed (km/h)', { beginAtZero: true }) } } }));
  const gcard = chartCard('Road speeds the twin was built from', `Median GPS bus speed by hour with the 25th to 75th percentile band${sel ? ' for the ' + nice(sel) + ' corridor' : ' for each corridor'}.`, gc, 'data/gps_corridor_hourly.json', 300);
  const facts = [['GPS rows read', q.source_gps_rows], ['Valid rows', q.valid_rows], ['Unique buses', q.unique_buses], ['Points matched to roads', q.matched_gps_points], ['Road segments with speeds', q.matched_ways]];
  gcard.append(el('div', { class: 'facts' }, facts.map(([k, val]) => el('div', {}, el('div', { class: 'label' }, k), el('div', { class: 'fact' }, Number(val).toLocaleString('en-US')))),
    el('div', {}, el('div', { class: 'label' }, 'Time window'), el('div', { class: 'fact' }, `${q.minimum_timestamp.slice(11, 16)} to ${q.maximum_timestamp.slice(11, 16)}`))));
  root.append(gcard, el('div', { style: 'height:16px' }), el('div', { class: 'card' }, el('h2', {}, 'How the digital twin is built'), el('p', { class: 'sub' }, 'Three public inputs feed one calibrated simulation, which produces everything this dashboard shows.'), pipeline(),
    el('div', { class: 'cap' }, 'Source: project report. The twin runs in SUMO; this dashboard only reads its saved results.')));
}
function cssAccent() { return getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(); }
