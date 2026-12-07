// Runtime data loader. Every file is fetched relative to ui/ (../data/...).
// Missing or malformed files raise a DataError that names the file.
export class DataError extends Error {
  constructor(file, detail) { super(`${file}: ${detail}`); this.file = file; this.detail = detail; }
}
const BASE = '../data/';
const cache = new Map();

async function getText(file) {
  let res;
  try { res = await fetch(BASE + file); }
  catch (e) { throw new DataError(file, 'could not be fetched (is the page served over http, not opened as a file?)'); }
  if (!res.ok) throw new DataError(file, `HTTP ${res.status}; file is missing from data/`);
  return res.text();
}
async function getJSON(file) {
  if (cache.has(file)) return cache.get(file);
  const text = await getText(file);
  let obj;
  try { obj = JSON.parse(text); } catch (e) { throw new DataError(file, 'is not valid JSON'); }
  cache.set(file, obj);
  return obj;
}
export function parseCSV(text, file = 'csv') {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) throw new DataError(file, 'has no data rows');
  const head = lines[0].split(',');
  return lines.slice(1).map(line => {
    const cells = line.split(',');
    const row = {};
    head.forEach((h, i) => { const n = Number(cells[i]); row[h] = cells[i] !== '' && !Number.isNaN(n) ? n : cells[i]; });
    return row;
  });
}
function need(cond, file, detail) { if (!cond) throw new DataError(file, detail); }

export async function loadCore() {
  const [kpiSummary, validation, predictor, mappo] = await Promise.all([
    getJSON('kpi_summary.json'), getJSON('validation.json'),
    getJSON('predictor_results.json'), getJSON('mappo_results.json'),
  ]);
  need(Array.isArray(kpiSummary) && kpiSummary.length > 0, 'kpi_summary.json', 'expected a non-empty array');
  for (const k of ['route', 'condition', 'policy', 'headway_cv', 'bunched_arrivals_pct', 'mean_passenger_wait_s', 'mean_trip_time_s'])
    need(k in kpiSummary[0], 'kpi_summary.json', `rows are missing field "${k}"`);
  need(Array.isArray(validation), 'validation.json', 'expected an array');
  return { kpiSummary, validation, predictor, mappo };
}
// Loaded on demand by later stages.
export const loadRoutes = () => getJSON('routes.json');
export const loadGpsHourly = () => getJSON('gps_corridor_hourly.json');
export const loadGpsQuality = () => getJSON('gps_quality.json');
export const loadHist = () => getJSON('headway_ratio_hist.json');
export const loadByHour = () => getJSON('bunched_by_hour.json');
export const loadReplay = (route, cond, seed = 1) => getJSON(`replay/${route}_${cond}_s${seed}.json`);
export async function loadRuns() {
  if (cache.has('kpi_runs.csv')) return cache.get('kpi_runs.csv');
  const rows = parseCSV(await getText('kpi_runs.csv'), 'kpi_runs.csv');
  cache.set('kpi_runs.csv', rows);
  return rows;
}
