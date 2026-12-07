// Screen 3: Time-Space diagram, drawn on canvas. Lines that touch mean buses bunched.
import { POLICIES, POLICY, el, routeLabel, scenarioLabel } from './util.js';
import { loadRun, ratioOf, clock, clockHM, T0 } from './replaydata.js';
import { cssVar } from './util.js';

const mem = { a: 'no_control', b: 'two_headway', dir: 0, dots: true };

function panel(run, g, patIdx, policyId, view, shared) {
  const wrap = el('div', { class: 'card tsp' });
  const canvas = el('canvas', { class: 'tscanvas', role: 'img', tabindex: '0', 'aria-label': `Time-space diagram, ${POLICY[policyId].label}` });
  const tip = el('div', { class: 'tstip' });
  wrap.append(el('h2', {}, el('span', { class: 'sym', style: `color:${POLICY[policyId].color}`, 'aria-hidden': 'true' }, POLICY[policyId].sym + ' '), POLICY[policyId].label), el('div', { class: 'tswrap' }, canvas, tip));
  const buses = run.policies[policyId].buses.filter(b => b.pat === patIdx);
  const M = { l: 52, r: 12, t: 10, b: 36 };
  let hover = null, drag = null;
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight, dpr = window.devicePixelRatio || 1; canvas.width = w * dpr; canvas.height = h * dpr; return { w, h, dpr }; }
  const X = (t, w) => M.l + ((t - view.t0) / (view.t1 - view.t0)) * (w - M.l - M.r);
  const Y = (s, h) => M.t + (1 - (s - view.s0) / (view.s1 - view.s0)) * (h - M.t - M.b);
  const invX = (px, w) => view.t0 + ((px - M.l) / (w - M.l - M.r)) * (view.t1 - view.t0);
  const invY = (py, h) => view.s0 + (1 - (py - M.t) / (h - M.t - M.b)) * (view.s1 - view.s0);
  function draw() {
    const { w, h, dpr } = size(), ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const text = cssVar('--text'), muted = cssVar('--muted'), grid = cssVar('--grid'), accent = cssVar('--accent');
    ctx.clearRect(0, 0, w, h); ctx.font = '12px Inter, system-ui, sans-serif'; ctx.fillStyle = muted; ctx.strokeStyle = grid; ctx.lineWidth = 1;
    const step = (view.t1 - view.t0) > 5400 ? 1800 : (view.t1 - view.t0) > 1800 ? 600 : 300;
    for (let t = Math.ceil(view.t0 / step) * step; t <= view.t1; t += step) { const x = X(t, w); ctx.beginPath(); ctx.moveTo(x, M.t); ctx.lineTo(x, h - M.b); ctx.stroke(); ctx.textAlign = 'center'; ctx.fillText(clockHM(t), x, h - M.b + 16); }
    const ss = Math.max(1, Math.round((view.s1 - view.s0) / 6));
    for (let s = Math.ceil(view.s0); s <= view.s1; s += ss) { const y = Y(s, h); ctx.beginPath(); ctx.moveTo(M.l, y); ctx.lineTo(w - M.r, y); ctx.stroke(); ctx.textAlign = 'right'; ctx.fillText(String(s), M.l - 6, y + 4); }
    ctx.textAlign = 'center'; ctx.fillText('Clock time (IST)', (M.l + w - M.r) / 2, h - 4);
    ctx.save(); ctx.translate(12, (M.t + h - M.b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('Stop index', 0, 0); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(M.l, M.t, w - M.l - M.r, h - M.t - M.b); ctx.clip();
    const drawBus = (b, color, lw) => { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); b.rows.forEach((r, i) => { const x = X(r.t, w), y = Y(r.stop, h); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); };
    ctx.globalAlpha = hover ? 0.28 : 0.75; buses.forEach(b => drawBus(b, muted, 1.1)); ctx.globalAlpha = 1;
    if (hover) drawBus(hover.bus, accent, 2.6);
    if (shared.dots) { ctx.fillStyle = '#DC322F'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; buses.forEach(b => b.rows.forEach(r => { const q = ratioOf(r); if (q != null && q < 0.2) { ctx.beginPath(); ctx.arc(X(r.t, w), Y(r.stop, h), 3.4, 0, 6.283); ctx.fill(); ctx.stroke(); } })); }
    if (drag) { ctx.fillStyle = accent; ctx.globalAlpha = 0.15; ctx.fillRect(Math.min(drag.x0, drag.x1), Math.min(drag.y0, drag.y1), Math.abs(drag.x1 - drag.x0), Math.abs(drag.y1 - drag.y0)); ctx.globalAlpha = 1; ctx.strokeStyle = accent; ctx.lineWidth = 1; ctx.strokeRect(Math.min(drag.x0, drag.x1), Math.min(drag.y0, drag.y1), Math.abs(drag.x1 - drag.x0), Math.abs(drag.y1 - drag.y0)); }
    ctx.restore();
  }
  function nearest(px, py) {
    const { w, h } = { w: canvas.clientWidth, h: canvas.clientHeight }; let best = null, bd = 12 * 12;
    for (const b of buses) for (const r of b.rows) { const dx = X(r.t, w) - px, dy = Y(r.stop, h) - py, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = { bus: b, row: r }; } }
    return best;
  }
  const pos = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.addEventListener('mousemove', e => {
    const p = pos(e);
    if (drag) { drag.x1 = p.x; drag.y1 = p.y; shared.redraw(); return; }
    const n = nearest(p.x, p.y); const same = (!n && !hover) || (n && hover && n.bus === hover.bus && n.row === hover.row);
    hover = n; if (!same) shared.redraw();
    if (n) { const q = ratioOf(n.row); tip.style.display = 'block'; tip.style.left = Math.min(p.x + 12, canvas.clientWidth - 200) + 'px'; tip.style.top = p.y + 12 + 'px';
      tip.innerHTML = `<strong>Bus ${run.busName(n.bus.bus)}</strong><br>${g.stops[n.row.stop].name} (stop ${n.row.stop})<br>${clock(n.row.t)}<br>Headway ratio: ${q == null ? 'unknown' : q.toFixed(2)}`; }
    else tip.style.display = 'none';
  });
  canvas.addEventListener('mouseleave', () => { hover = null; tip.style.display = 'none'; if (!drag) shared.redraw(); });
  canvas.addEventListener('mousedown', e => { const p = pos(e); drag = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }; });
  window.addEventListener('mouseup', e => {
    if (!drag) return; const d = drag; drag = null; const w = canvas.clientWidth, h = canvas.clientHeight;
    if (Math.abs(d.x1 - d.x0) > 8 && Math.abs(d.y1 - d.y0) > 8) {
      const ta = invX(Math.min(d.x0, d.x1), w), tb = invX(Math.max(d.x0, d.x1), w), sa = invY(Math.max(d.y0, d.y1), h), sb = invY(Math.min(d.y0, d.y1), h);
      Object.assign(view, { t0: ta, t1: tb, s0: Math.max(0, sa), s1: Math.min(g.stops.length - 1, sb) });
    }
    shared.redraw();
  });
  canvas.addEventListener('dblclick', () => shared.reset());
  return { wrap, draw };
}

export async function renderTimeSpace(root, state) {
  const run = await loadRun(state.route, state.cond, state.seed);
  const rl = routeLabel(state.route), sl = scenarioLabel(state.cond);
  const nDir = run.patGeo.length; if (mem.dir >= nDir) mem.dir = 0;
  root.append(el('h1', {}, 'Time-Space Analysis'),
    el('p', { class: 'lede' }, `${rl} · ${sl}. Each line is one bus travelling along the route. When two lines touch, the buses are bunched.`));
  root.append(el('div', { class: 'banner' }, el('strong', {}, `Replay of saved simulation run, seed ${state.seed}.`), ' Drag on a chart to zoom both charts together; double-click to reset.'));
  const dirSeg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Direction' }, ...run.patGeo.map((g, i) => el('button', { type: 'button', class: 'segbtn', 'aria-pressed': String(i === mem.dir), onclick: () => { mem.dir = i; build(); paintDir(); } }, g.label)));
  const paintDir = () => [...dirSeg.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === mem.dir)));
  const sel = id => { const s = el('select', { 'aria-label': 'Policy' }, POLICIES.map(p => el('option', { value: p.id }, p.label))); s.value = id; return s; };
  const selA = sel(mem.a), selB = sel(mem.b);
  const dots = el('input', { type: 'checkbox', ...(mem.dots ? { checked: '' } : {}) });
  const reset = el('button', { class: 'btn', type: 'button' }, 'Reset zoom');
  root.append(el('div', { class: 'card controls-bar' }, el('div', { class: 'ctl-row' }, dirSeg), el('div', { class: 'ctl-row' },
    el('label', { class: 'check' }, 'Left ', selA), el('label', { class: 'check' }, 'Right ', selB), el('label', { class: 'check' }, dots, ' Mark bunched arrivals (ratio below 0.2) as red dots'), reset)));
  const host = el('div', { class: 'tsgrid' }); root.append(host);
  root.append(el('div', { class: 'cap' }, 'Source: data/replay/' + state.route + '_' + state.cond + '_s' + state.seed + '.json and data/routes.json. Y axis is stop index; hover a point for the stop name.'));
  let panels = [], view;
  const shared = { dots: mem.dots, redraw: () => panels.forEach(p => p.draw()), reset: () => { Object.assign(view, base()); shared.redraw(); } };
  function base() { const g = run.patGeo[mem.dir]; return { t0: T0, t1: run.tMax, s0: 0, s1: g.stops.length - 1 }; }
  function build() {
    host.replaceChildren(); view = base(); const g = run.patGeo[mem.dir];
    panels = [selA.value, selB.value].map(pid => panel(run, g, mem.dir, pid, view, shared)); panels.forEach(p => host.append(p.wrap)); shared.redraw();
  }
  selA.addEventListener('change', () => { mem.a = selA.value; build(); }); selB.addEventListener('change', () => { mem.b = selB.value; build(); });
  dots.addEventListener('change', () => { mem.dots = dots.checked; shared.dots = mem.dots; shared.redraw(); }); reset.addEventListener('click', shared.reset);
  const onResize = () => shared.redraw(); window.addEventListener('resize', onResize);
  build();
  return () => window.removeEventListener('resize', onResize);
}
