// Formatting and policy metadata shared by every screen.
export const POLICIES = [
  { id: 'no_control',  label: 'No control',  color: 'var(--p-no_control)',  hex: '#9E9E9E', sym: '●' },
  { id: 'schedule',    label: 'Schedule',    color: 'var(--p-schedule)',    hex: '#4C78A8', sym: '■' },
  { id: 'daganzo',     label: 'Daganzo',     color: 'var(--p-daganzo)',     hex: '#F58518', sym: '▲' },
  { id: 'two_headway', label: 'Two-headway', color: 'var(--p-two_headway)', hex: '#54A24B', sym: '◆' },
];
export const EXTRA_POLICIES = [
  { id: 'mappo_with_pred', label: 'MAPPO (with predictions)', color: '#8E6BBF', hex: '#8E6BBF', sym: '\u2605' },
  { id: 'mappo_no_pred',   label: 'MAPPO (no predictions)',   color: '#B7A2DB', hex: '#B7A2DB', sym: '\u271A' },
  { id: 'ippo',            label: 'IPPO',                     color: '#6B4FA0', hex: '#6B4FA0', sym: '\u2716' },
];
export const POLICY = Object.fromEntries([...POLICIES, ...EXTRA_POLICIES].map(p => [p.id, p]));
// Learned-controller rows exist only when Part 3 has delivered real results.
export function mappoRows(data) {
  const m = data.mappo;
  if (!m || m.status === 'pending' || !Array.isArray(m.rows) || m.rows.length === 0) return [];
  return m.rows.filter(r => POLICY[r.policy]);
}
export function policiesPresent(data) {
  const ids = new Set(mappoRows(data).map(r => r.policy));
  return [...POLICIES, ...EXTRA_POLICIES.filter(p => ids.has(p.id))];
}
// Summary rows plus any real MAPPO rows, in the same shape. Missing metrics stay null.
export function allRows(data) {
  const out = data.kpiSummary.slice();
  for (const r of mappoRows(data)) {
    const nc = data.kpiSummary.find(k => k.route === r.route && k.condition === r.condition && k.policy === 'no_control');
    out.push({ ...r, bunched_pct_r50: r.bunched_pct_r50 ?? null,
      extra_trip_min_vs_no_control: nc && r.mean_trip_time_s != null ? (r.mean_trip_time_s - nc.mean_trip_time_s) / 60 : null,
      cv_reduction_pct_vs_no_control: nc && r.headway_cv != null ? (1 - r.headway_cv / nc.headway_cv) * 100 : null, _learned: true });
  }
  return out;
}
export const fmtOr = (v, f) => (v == null || Number.isNaN(v) ? '\u2014' : f(v));
export const ROUTES = [
  { id: '375d', label: '375-D' },
  { id: '378',  label: '378' },
  { id: '401m', label: '401-M (held out)' },
];
export const SCENARIOS = [
  { id: 'base',      label: 'Normal day' },
  { id: 'rain',      label: 'Rain' },
  { id: 'breakdown', label: 'Bus breakdown' },
];
export const DISCLAIMER = 'Results are from a calibrated simulation of BMTC routes (road speeds from 1 Aug 2019 GPS, timetable of 16 Nov 2026, assumed passenger demand). Not measured real-world savings.';

export const fmtCV  = v => v.toFixed(2);
export const fmtPct = v => v.toFixed(1) + '%';
export const fmtSec = v => Math.round(v).toLocaleString('en-US') + ' s';
export const minTip = s => (Math.abs(s) > 600 ? ` (= ${(s / 60).toFixed(1)} min)` : '');
export const routeLabel = id => (ROUTES.find(r => r.id === id) || {}).label || id;
export const scenarioLabel = id => (SCENARIOS.find(s => s.id === id) || {}).label || id;

export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
