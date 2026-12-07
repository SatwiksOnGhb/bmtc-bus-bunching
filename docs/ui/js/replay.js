// Screen 2: Live Replay of saved simulation runs (selectable seed). Not live data.
import { POLICIES, POLICY, el, routeLabel, scenarioLabel, SCENARIOS } from './util.js';
import { loadRun, busesAt, clock, STATUS_COLOR, STATUS_LABEL, T0 } from './replaydata.js';

const mem = { T: T0, speed: 5, compare: false, a: 'no_control', b: 'two_headway', lastCond: null, lastRoute: null };

function makePanel(host, run, policyId, theme) {
  const mapDiv = el('div', { class: 'map', role: 'application', 'aria-label': 'Route map with moving buses' });
  const title = el('div', { class: 'maptitle' });
  const counters = el('div', { class: 'counters' });
  host.append(title, mapDiv, counters);
  const map = L.map(mapDiv, { zoomControl: true, preferCanvas: true, attributionControl: true });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: theme === 'dark' ? 'tiles-dark' : '', attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
  const all = [];
  const dirColor = ['#4C78A8', '#9B6FB3'];
  run.route.directions.forEach((d, i) => {
    const g = run.geo[d.pattern_id];
    L.polyline(g.path, { color: dirColor[i % 2], weight: 3, opacity: 0.65, dashArray: i % 2 ? '6 5' : null }).addTo(map).bindTooltip(g.label, { sticky: true });
    g.path.forEach(p => all.push(p));
    g.stops.forEach(s => L.circleMarker([s.lat, s.lon], { radius: 3, weight: 1, color: '#444', fillColor: '#fff', fillOpacity: 1 }).addTo(map).bindTooltip(`${s.idx}. ${s.name}`));
  });
  map.fitBounds(L.latLngBounds(all), { padding: [20, 20] });
  const markers = new Map();
  let current = [];
  function setPolicy(id) { policyId = id; title.textContent = ''; title.append(el('span', { class: 'sym', style: `color:${POLICY[id].color}`, 'aria-hidden': 'true' }, POLICY[id].sym + ' '), POLICY[id].label); }
  setPolicy(policyId);
  function update(T) {
    current = busesAt(run, policyId, T);
    const seen = new Set();
    for (const b of current) {
      seen.add(b.bus);
      const col = STATUS_COLOR[b.status], big = b.status === 'bunched';
      const tip = `Bus ${b.name}\nStop: ${b.stopName}\nLoad: ${b.row.load}, waiting at stop: ${b.row.wait}\nSchedule deviation: ${(b.row.dev / 60).toFixed(1)} min\nHeadway ratio: ${b.ratio == null ? 'unknown' : b.ratio.toFixed(2)} (${STATUS_LABEL[b.status]})`;
      let m = markers.get(b.bus);
      if (!m) { m = L.circleMarker(b.pos, { radius: 6 }).addTo(map).bindTooltip('', { direction: 'top' }); markers.set(b.bus, m); }
      m.setLatLng(b.pos); m.setStyle({ fillColor: col, fillOpacity: 0.95, color: big ? '#000' : '#fff', weight: big ? 2.5 : 1.5, radius: big ? 8 : 6 });
      m.setTooltipContent(tip.replace(/\n/g, '<br>'));
    }
    for (const [id, m] of markers) if (!seen.has(id)) { map.removeLayer(m); markers.delete(id); }
    const bunched = current.filter(b => b.status === 'bunched').length;
    counters.textContent = `Buses on road: ${current.length}  ·  currently bunched: ${bunched}`;
    return current;
  }
  return { update, setPolicy, map, destroy() { map.remove(); }, get policy() { return policyId; }, get current() { return current; } };
}

export async function renderReplay(root, state, data, ctx) {
  const run = await loadRun(state.route, state.cond, state.seed);
  const rl = routeLabel(state.route), sl = scenarioLabel(state.cond);
  const dispose = [];
  const tEnd = Math.ceil(run.tMax);
  let switchedNote = null;
  if (mem.lastCond && mem.lastRoute === state.route && mem.lastCond !== state.cond) switchedNote = `Switched to saved run: ${sl}`;
  mem.lastCond = state.cond; mem.lastRoute = state.route;
  mem.T = Math.min(Math.max(mem.T, T0), tEnd);

  root.append(el('h1', {}, 'Live Replay'),
    el('p', { class: 'lede' }, `${rl} · ${sl}. Buses move along the road between logged stop arrivals.`));
  root.append(el('div', { class: 'banner' }, el('strong', {}, `Replay of saved simulation run, seed ${state.seed}.`), ' This is pre-computed, not live SUMO and not a real BMTC feed. Real-time SUMO runs stay in the Streamlit dashboard.'));
  if (switchedNote) { const toast = el('div', { class: 'toast', role: 'status' }, switchedNote); root.append(toast); setTimeout(() => toast.remove(), 4000); }

  // Controls
  const playBtn = el('button', { class: 'btn primary', type: 'button', 'aria-label': 'Play' }, '▶ Play');
  const stepBtn = el('button', { class: 'btn', type: 'button', title: 'Advance one minute' }, 'Step +1 min');
  const slider = el('input', { type: 'range', min: String(T0), max: String(tEnd), step: '1', value: String(mem.T), 'aria-label': 'Time of day' });
  const clockEl = el('span', { class: 'clock', 'aria-live': 'off' }, clock(mem.T));
  const speedBtns = [1, 5, 15, 60].map(s => el('button', { type: 'button', class: 'segbtn', 'data-s': String(s), 'aria-pressed': String(mem.speed === s), onclick: () => { mem.speed = s; paintSpeed(); } }, s + 'x'));
  const paintSpeed = () => speedBtns.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.s) === mem.speed)));
  const polSel = id => { const s = el('select', { 'aria-label': 'Policy' }, POLICIES.map(p => el('option', { value: p.id }, p.label))); s.value = id; return s; };
  const selA = polSel(mem.a), selB = polSel(mem.b);
  const lblB = el('label', { class: 'check' }, 'versus ', selB);
  const cmp = el('input', { type: 'checkbox', ...(mem.compare ? { checked: '' } : {}) });
  const scBtns = SCENARIOS.map(s => el('button', { type: 'button', class: 'segbtn', 'aria-pressed': String(s.id === state.cond), onclick: () => ctx.setScenario(s.id) }, s.label));
  root.append(el('div', { class: 'card controls-bar' },
    el('div', { class: 'ctl-row' }, playBtn, stepBtn, el('div', { class: 'seg', role: 'group', 'aria-label': 'Playback speed' }, ...speedBtns), clockEl),
    el('div', { class: 'ctl-row' }, slider),
    el('div', { class: 'ctl-row' },
      el('label', { class: 'check' }, 'Policy ', selA), lblB,
      el('label', { class: 'check' }, cmp, ' Compare two policies'),
      el('div', { class: 'seg', role: 'group', 'aria-label': 'Saved run' }, ...scBtns))));

  const mapsHost = el('div', { class: 'maps' });
  const alertsBox = el('div', { class: 'card alerts' });
  root.append(el('div', { class: 'replay-grid' }, mapsHost, alertsBox));
  let panels = [];
  const theme = document.documentElement.dataset.theme;
  function buildPanels() {
    panels.forEach(p => p.destroy()); mapsHost.replaceChildren(); panels = [];
    mem.compare = cmp.checked; lblB.style.display = mem.compare ? '' : 'none';
    mapsHost.classList.toggle('two', mem.compare);
    const ids = mem.compare ? [selA.value, selB.value] : [selA.value];
    ids.forEach(id => { const h = el('div', { class: 'mappanel card' }); mapsHost.append(h); panels.push(makePanel(h, run, id, theme)); });
    setTimeout(() => panels.forEach(p => p.map.invalidateSize()), 60);
    draw();
  }
  function draw() {
    const T = mem.T; slider.value = String(T); clockEl.textContent = clock(T);
    const lists = panels.map(p => p.update(T));
    alertsBox.replaceChildren(el('h2', {}, 'Alerts'), el('p', { class: 'sub' }, 'Rule-based alerts from logged headways, not the ML predictor. They list buses whose latest logged headway ratio is below 0.2.'));
    panels.forEach((p, i) => {
      const bunched = lists[i].filter(b => b.status === 'bunched').sort((a, b) => b.row.t - a.row.t).slice(0, 8);
      if (panels.length > 1) alertsBox.append(el('div', { class: 'alerthead' }, POLICY[p.policy].label));
      if (!bunched.length) alertsBox.append(el('div', { class: 'note' }, 'No bunched buses at this time.'));
      bunched.forEach(b => alertsBox.append(el('div', { class: 'alert' }, el('span', { class: 'dot', style: `background:${STATUS_COLOR.bunched}`, 'aria-hidden': 'true' }),
        el('div', {}, `Bus ${b.name} is bunched with the bus ahead near ${b.stopName}`, el('div', { class: 'cap' }, `${clock(b.row.t)} · headway ratio ${b.ratio.toFixed(2)}`)))));
    });
    alertsBox.append(el('div', { class: 'legend', style: 'margin-top:12px' }, ...['normal', 'close', 'bunched', 'unknown'].map(s => el('span', { class: 'chip' }, el('span', { class: 'dot', style: `background:${STATUS_COLOR[s]}` }), s === 'normal' ? 'normal (ratio 0.5+)' : s === 'close' ? 'close (0.2 to 0.5)' : s === 'bunched' ? 'bunched (below 0.2)' : 'unknown'))),
      el('div', { class: 'cap' }, 'Bunched buses also get a larger marker with a dark outline. The logs do not record the hold applied at each stop, so none is shown.'));
  }
  cmp.addEventListener('change', buildPanels); selA.addEventListener('change', () => { mem.a = selA.value; panels[0].setPolicy(selA.value); draw(); });
  selB.addEventListener('change', () => { mem.b = selB.value; if (panels[1]) { panels[1].setPolicy(selB.value); draw(); } });
  slider.addEventListener('input', () => { mem.T = Number(slider.value); draw(); });
  stepBtn.addEventListener('click', () => { mem.T = Math.min(tEnd, mem.T + 60); draw(); });
  let playing = false, raf = 0, last = 0, acc = 0;
  function tick(ts) {
    if (!playing) return;
    if (last) { mem.T = Math.min(tEnd, mem.T + ((ts - last) / 1000) * mem.speed); acc += ts - last; }
    last = ts;
    if (acc > 90) { acc = 0; draw(); }
    if (mem.T >= tEnd) { setPlaying(false); draw(); return; }
    raf = requestAnimationFrame(tick);
  }
  function setPlaying(v) { playing = v; last = 0; playBtn.textContent = v ? '❚❚ Pause' : '▶ Play'; playBtn.setAttribute('aria-label', v ? 'Pause' : 'Play'); if (v) { if (mem.T >= tEnd) mem.T = T0; raf = requestAnimationFrame(tick); } }
  playBtn.addEventListener('click', () => setPlaying(!playing));
  buildPanels();
  window.__replay = { run, mem, draw, setPlaying };
  return () => { playing = false; cancelAnimationFrame(raf); panels.forEach(p => p.destroy()); };
}
