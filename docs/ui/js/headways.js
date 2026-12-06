// Screen 5: Headway Quality.
import { POLICIES, el, fmtPct, routeLabel, scenarioLabel } from './util.js';
import { loadHist, loadByHour } from './data.js';
import { track, theme, axis, chartCard, legend } from './charts.js';

const POINTS = { no_control: 'circle', schedule: 'rect', daganzo: 'triangle', two_headway: 'rectRot' };

export async function renderHeadways(root, state) {
  const [hist, byHour] = await Promise.all([loadHist(), loadByHour()]);
  const rl = routeLabel(state.route), sl = scenarioLabel(state.cond), t = theme();
  root.append(el('h1', {}, 'Headway Quality'),
    el('p', { class: 'lede' }, `How evenly buses are spaced on ${rl}, ${sl}. A headway ratio of 1.0 is exactly the scheduled gap; below 0.2 counts as bunched and below 0.5 as close.`),
    legend(POLICIES.map(p => ({ label: p.label, color: p.color, sym: p.sym }))));

  const block = hist.data[state.route] && hist.data[state.route][state.cond];
  if (!block) { root.append(el('div', { class: 'card err' }, el('h2', {}, 'Data problem'), el('p', {}, 'headway_ratio_hist.json has no entry for this selection.'))); return; }
  const edges = hist.bin_edges, mids = edges.slice(0, -1).map((e, i) => (e + edges[i + 1]) / 2);
  const refLines = {
    id: 'refs',
    afterDatasetsDraw(c) {
      const { ctx, scales: { x, y } } = c;
      ctx.save(); ctx.font = '12px Inter, system-ui, sans-serif'; ctx.fillStyle = t.text; ctx.strokeStyle = t.muted; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.4;
      [[0.2, 'bunched < 0.2'], [1.0, 'scheduled gap = 1.0']].forEach(([v, lab]) => {
        const px = x.getPixelForValue(v); ctx.beginPath(); ctx.moveTo(px, y.top); ctx.lineTo(px, y.bottom); ctx.stroke(); ctx.fillText(lab, px + 5, y.top + 12);
      });
      ctx.restore();
    },
  };
  const canvas = el('canvas', { role: 'img', 'aria-label': `Distribution of headway ratio by policy, ${rl}, ${sl}` });
  track(new Chart(canvas, {
    type: 'scatter',
    data: { datasets: POLICIES.map(p => ({
      label: p.label, showLine: true, borderColor: p.hex, backgroundColor: p.hex, pointStyle: POINTS[p.id], pointRadius: 3.5, borderWidth: 2, tension: 0.25,
      data: block[p.id].share.map((s, i) => ({ x: mids[i], y: s * 100 })),
    })) },
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y.toFixed(1)}% of arrivals at ratio ${(c.parsed.x - 0.05).toFixed(1)} to ${(c.parsed.x + 0.05).toFixed(1)}` } } },
      scales: { x: axis('Headway ratio (forward headway / scheduled headway)', { min: 0, max: 3 }), y: axis('Share of arrivals (%)', { beginAtZero: true }) } },
    plugins: [refLines],
  }));
  const histCard = chartCard('Holding moves arrivals toward the scheduled gap', `Distribution of headway ratio, ${rl}, ${sl}. The last bin includes ratios of 2.9 and above.`, canvas, 'data/headway_ratio_hist.json', 340);
  root.append(histCard);

  const shares = el('div', { class: 'status', style: 'margin:12px 0 16px;grid-template-columns:repeat(4,minmax(0,1fr))' });
  POLICIES.forEach(p => {
    const b = block[p.id], below = (b.share[0] + b.share[1]) * 100;
    shares.append(el('div', { class: 'card kpi' }, el('div', { class: 'label' }, el('span', { class: 'sym', style: `color:${p.color}`, 'aria-hidden': 'true' }, p.sym + ' '), p.label),
      el('div', { class: 'big' }, fmtPct(below)), el('div', { class: 'cap' }, `of ${b.n.toLocaleString('en-US')} arrivals have ratio below 0.2`)));
  });
  root.append(shares);

  const rows = byHour.filter(r => r.route === state.route && r.condition === state.cond);
  const hours = [...new Set(rows.map(r => r.hour_ist))].sort((a, b) => a - b);
  const runningBand = {
    id: 'running',
    beforeDatasetsDraw(c) {
      const { ctx, scales: { x, y } } = c; const x0 = x.getPixelForValue(10.5);
      ctx.save(); ctx.fillStyle = t.grid; ctx.globalAlpha = 0.55; ctx.fillRect(x0, y.top, x.right - x0, y.bottom - y.top); ctx.globalAlpha = 1;
      ctx.fillStyle = t.muted; ctx.font = '12px Inter, system-ui, sans-serif'; ctx.fillText('trips still running (fewer arrivals)', x0 + 8, y.top + 14); ctx.restore();
    },
  };
  const c2 = el('canvas', { role: 'img', 'aria-label': `Bunched share by hour, ${rl}, ${sl}` });
  track(new Chart(c2, {
    type: 'line',
    data: { datasets: POLICIES.map(p => ({
      label: p.label, borderColor: p.hex, backgroundColor: p.hex, pointStyle: POINTS[p.id], pointRadius: 4, borderWidth: 2,
      segment: { borderDash: ctx => (ctx.p1.parsed.x >= 11 ? [4, 4] : undefined) },
      data: hours.map(h => { const r = rows.find(x => x.policy === p.id && x.hour_ist === h); return r ? { x: h, y: r.bunched_pct, n: r.n } : null; }).filter(Boolean),
    })) },
    options: { responsive: true, maintainAspectRatio: false, parsing: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmtPct(c.parsed.y)} bunched (${c.raw.n.toLocaleString('en-US')} arrivals)` } } },
      scales: { x: axis('Hour of day (IST)', { type: 'linear', min: hours[0], max: hours[hours.length - 1], ticks: { stepSize: 1, color: t.muted, font: { size: 12 }, callback: v => String(v).padStart(2, '0') + ':00' } }),
        y: axis('Arrivals under 20% of scheduled gap (%)', { beginAtZero: true }) } },
    plugins: [runningBand],
  }));
  root.append(chartCard('When in the day bunching happens', `Bunched share by hour, ${rl}, ${sl}. Solid lines are 07:00 to 10:59; dotted lines are trips that left before 11:00 and are still running.`, c2, 'data/bunched_by_hour.json', 320));
}
