// Shared replay helpers: row indexing, route geometry and bus position.
import { loadRoutes, loadReplay } from './data.js';

export const T0 = 25200; // 07:00 IST in seconds after midnight
export const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, x = s % 60; return [h, m, x].map(n => String(n).padStart(2, '0')).join(':'); };
export const clockHM = s => clock(s).slice(0, 5);
export const ratioOf = r => (r.fwd == null || !r.sched ? null : r.fwd / r.sched);
export function status(ratio) { return ratio == null ? 'unknown' : ratio < 0.2 ? 'bunched' : ratio < 0.5 ? 'close' : 'normal'; }
export const STATUS_COLOR = { bunched: '#DC322F', close: '#F5A623', normal: '#2EA043', unknown: '#8A8F98' };
export const STATUS_LABEL = { bunched: 'bunched', close: 'close', normal: 'normal', unknown: 'unknown' };

function dist(a, b) { // metres, equirectangular; [lat, lon]
  const k = Math.PI / 180, mx = (b[1] - a[1]) * k * Math.cos(((a[0] + b[0]) / 2) * k), my = (b[0] - a[0]) * k;
  return Math.sqrt(mx * mx + my * my) * 6371000;
}
// Geometry for one direction: path as [lat, lon], cumulative distance, stop distance along path.
function buildGeometry(dir) {
  const path = dir.path.map(p => [p[1], p[0]]);
  const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + dist(path[i - 1], path[i]));
  let prev = 0; const stopV = [], stopD = [];
  for (const s of dir.stops) {
    let best = prev, bd = Infinity;
    for (let i = prev; i < path.length; i++) { const d = dist(path[i], [s.lat, s.lon]); if (d < bd) { bd = d; best = i; } }
    stopV.push(best); stopD.push(cum[best]); prev = best;
  }
  return { path, cum, stopD, stops: dir.stops, key: dir.key, label: dir.label, pattern_id: dir.pattern_id };
}
export function pointAt(g, d) {
  const cum = g.cum; if (d <= 0) return g.path[0]; if (d >= cum[cum.length - 1]) return g.path[g.path.length - 1];
  let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
  const f = (d - cum[lo]) / ((cum[hi] - cum[lo]) || 1); return [g.path[lo][0] + f * (g.path[hi][0] - g.path[lo][0]), g.path[lo][1] + f * (g.path[hi][1] - g.path[lo][1])];
}

export async function loadRun(routeId, cond, seed = 1) {
  const [routes, rp] = await Promise.all([loadRoutes(), loadReplay(routeId, cond, seed)]);
  const route = routes.find(r => r.id === routeId);
  if (!route) throw new Error('routes.json has no route ' + routeId);
  const geo = {}; route.directions.forEach(d => { geo[d.pattern_id] = buildGeometry(d); });
  // Match patterns by pattern_id, never by array position.
  const patGeo = rp.patterns.map(pid => { const g = geo[pid]; if (!g) throw new Error(`replay pattern ${pid} not found in routes.json`); return g; });
  const ci = Object.fromEntries(rp.columns.map((c, i) => [c, i]));
  const policies = {};
  for (const [pid, rows] of Object.entries(rp.policies)) {
    const byBus = new Map();
    for (const r of rows) {
      const o = { bus: r[ci.bus], pat: r[ci.pattern], stop: r[ci.stop_idx], t: r[ci.t], fwd: r[ci.fwd_headway_s], sched: r[ci.scheduled_headway_s], dev: r[ci.sched_dev_s], dwell: r[ci.dwell_s] || 0, load: r[ci.load], wait: r[ci.waiting_at_stop] };
      if (!byBus.has(o.bus)) byBus.set(o.bus, []); byBus.get(o.bus).push(o);
    }
    const buses = [...byBus.entries()].map(([bus, list]) => { list.sort((a, b) => a.t - b.t); return { bus, pat: list[0].pat, rows: list, start: list[0].t, end: list[list.length - 1].t + list[list.length - 1].dwell }; });
    policies[pid] = { buses, tMax: Math.max(...buses.map(b => b.end)), allRows: rows.length };
  }
  const busName = i => { const s = rp.buses[i] || String(i); return s.includes(':') ? s.split(':')[1] : s; };
  return { route, rp, geo, patGeo, policies, busName, tMax: Math.max(...Object.values(policies).map(p => p.tMax)) };
}

// Where is each bus at time T? Visible from its first arrival until its last arrival plus dwell.
export function busesAt(run, policyId, T) {
  const out = [];
  for (const b of run.policies[policyId].buses) {
    if (T < b.start || T > b.end) continue;
    const g = run.patGeo[b.pat], rows = b.rows;
    let lo = 0, hi = rows.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (rows[m].t <= T) lo = m; else hi = m - 1; }
    const k = rows[lo], next = rows[lo + 1];
    let d = g.stopD[k.stop];
    if (next) { const depart = k.t + k.dwell; if (T > depart) { const span = next.t - depart; const f = span > 0 ? Math.min(1, (T - depart) / span) : 1; d = g.stopD[k.stop] + f * (g.stopD[next.stop] - g.stopD[k.stop]); } }
    const ratio = ratioOf(k);
    out.push({ bus: b.bus, name: run.busName(b.bus), pos: pointAt(g, d), row: k, ratio, status: status(ratio), stopName: g.stops[k.stop] ? g.stops[k.stop].name : '', dirLabel: g.label });
  }
  return out;
}
