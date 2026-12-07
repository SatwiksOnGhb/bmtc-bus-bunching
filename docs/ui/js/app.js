// App shell: state, routing, global selectors, theme, error handling.
import { loadCore, DataError } from './data.js';
import { ROUTES, SCENARIOS, DISCLAIMER, el } from './util.js';
import { SCREENS } from './screens.js';
import { renderOverview } from './overview.js';
import { renderPolicies } from './policies.js';
import { renderHeadways } from './headways.js';
import { renderValidation } from './validation.js';
import { renderReplay } from './replay.js';
import { renderTimeSpace } from './timespace.js';
import { renderLearned } from './learned.js';
import { renderAbout } from './about.js';
import { disposeCharts } from './charts.js';

const store = {
  get(k, d) { try { return localStorage.getItem('bmtc.' + k) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('bmtc.' + k, v); } catch (e) { /* storage unavailable */ } },
};
const state = {
  route: store.get('route', '375d'),
  cond: store.get('cond', 'base'),
  seed: store.get('seed', '1'),
  theme: store.get('theme', 'light'),
  screen: (location.hash || '#overview').slice(1),
};
if (!ROUTES.some(r => r.id === state.route)) state.route = '375d';
if (!SCENARIOS.some(s => s.id === state.cond)) state.cond = 'base';
const SEEDS = ['1', '2', '3', '4', '5', '101', '102', '103'];
if (!SEEDS.includes(String(state.seed))) state.seed = '1';
if (!SCREENS.some(s => s.id === state.screen)) state.screen = 'overview';

let data = null;
const main = document.getElementById('main');

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  const b = document.getElementById('btn-theme');
  b.textContent = state.theme === 'dark' ? 'Light mode' : 'Dark mode';
  b.setAttribute('aria-pressed', String(state.theme === 'dark'));
}
function buildChrome() {
  const sr = document.getElementById('sel-route'), sc = document.getElementById('sel-cond');
  ROUTES.forEach(r => sr.append(el('option', { value: r.id }, r.label)));
  SCENARIOS.forEach(s => sc.append(el('option', { value: s.id }, s.label)));
  const ss = document.getElementById('sel-seed');
  SEEDS.forEach(v => ss.append(el('option', { value: v }, 'Seed ' + v)));
  ss.value = state.seed;
  ss.addEventListener('change', () => setState({ seed: ss.value }));
  sr.value = state.route; sc.value = state.cond;
  sr.addEventListener('change', () => setState({ route: sr.value }));
  sc.addEventListener('change', () => setState({ cond: sc.value }));
  document.getElementById('btn-theme').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark'; store.set('theme', state.theme); applyTheme(); render();
  });
  const nav = document.getElementById('nav');
  SCREENS.forEach((s, i) => nav.append(el('button', { class: 'nav-item', type: 'button', 'data-screen': s.id,
    onclick: () => { location.hash = s.id; } }, el('span', { class: 'num' }, String(i + 1)), s.label)));
  document.getElementById('disclaimer').textContent = DISCLAIMER;
  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (SCREENS.some(s => s.id === id)) { state.screen = id; render(); main.focus(); }
  });
}
function showError(err) {
  main.replaceChildren(el('h1', {}, 'Data could not be loaded'),
    el('div', { class: 'card err' }, el('h2', {}, err instanceof DataError ? `Problem with ${err.file}` : 'Unexpected error'),
      el('p', {}, err.message),
      el('p', { class: 'note' }, 'Run python -m http.server 8000 from the folder that contains ui/ and data/, then open http://localhost:8000/ui/. Do not open index.html directly.')));
}
let disposer = null, token = 0;
function setState(patch) {
  Object.assign(state, patch);
  if (patch.route) store.set('route', state.route); if (patch.cond) store.set('cond', state.cond); if (patch.seed) store.set('seed', state.seed);
  document.getElementById('sel-route').value = state.route; document.getElementById('sel-cond').value = state.cond; document.getElementById('sel-seed').value = state.seed; render();
}
const RENDERERS = { overview: renderOverview, policies: renderPolicies, headways: renderHeadways, validation: renderValidation, replay: renderReplay, timespace: renderTimeSpace, learned: renderLearned, about: renderAbout };
async function render() {
  document.querySelectorAll('.nav-item').forEach(b => {
    if (b.dataset.screen === state.screen) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  if (!data) return;
  const my = ++token;
  if (typeof disposer === 'function') { try { disposer(); } catch (e) { console.error(e); } }
  disposer = null; disposeCharts();
  const screen = SCREENS.find(s => s.id === state.screen);
  const box = document.createElement('div');
  main.replaceChildren(box);
  try {
    const fn = RENDERERS[screen.id];
    const d = await fn(box, state, data, { setScenario: cond => setState({ cond }) });
    if (my !== token) { if (typeof d === 'function') d(); return; }
    disposer = d;
    if (screen.id === 'replay') window.dispatchEvent(new Event('resize'));
  } catch (e) { if (my === token) { console.error(e); showError(e); } }
}
async function boot() {
  applyTheme(); buildChrome();
  try { data = await loadCore(); } catch (e) { console.error(e); showError(e); return; }
  render();
}
boot();
