// Screen 8: About and Limitations.
import { el } from './util.js';
const LIMITS = [
  ['Simulation only', 'Every result comes from a calibrated SUMO simulation, not from measured BMTC operations. No real-world savings are claimed.'],
  ['2019 road speeds, one calibration factor', 'Speeds come from 1 Aug 2019 GPS (before COVID). One factor (2.35) was tuned on 375-D only. 401-M (held out) simulates 13.0% faster than its timetable.'],
  ['Assumed passenger demand', 'Demand is modelled at 0.4 passengers per minute per stop, doubling around 08:30, because stop-level ridership is not public. On 378 buses fill up and passengers may be left behind.'],
  ['Uncalibrated background traffic', 'Traffic is 200 vehicles per hour per direction with an assumed two-wheeler, car and auto mix. Vehicles stuck for more than two minutes are removed.'],
  ['Timetable simplifications', 'The timetable has near-duplicate trips, so one trip per two minutes is kept. Trips are not linked and there are no terminal layovers.'],
  ['Strict bunching threshold', 'A bus is bunched when its gap is under 20% of the scheduled gap. The 50% threshold and headway CV are reported too.'],
  ['Small simulator glitches', '24 of 288 runs had 1 to 3 buses briefly stuck and moved ahead.'],
  ['Saved replay only', 'The replay is a pre-computed run; choose one of 8 saved seeds with the Seed menu. The logs do not record the hold applied at each stop, so none is shown.'],
];
export function renderAbout(root) {
  root.append(el('h1', {}, 'About & Limitations'),
    el('p', { class: 'lede' }, 'Early-Warning Prediction and Multi-Agent Reinforcement Learning Control for Bus Bunching on BMTC Routes. Artificial Intelligence and Machine Learning (IS353IA), RV College of Engineering.'));
  const team = [['Varun D Sawalkar', 'Part 1', 'Data and baselines'], ['Satwik Ray', 'Part 2', 'Digital twin and dashboard'], ['Vikas S Nidagunde', 'Part 3', 'Predictor and MAPPO']];
  root.append(el('div', { class: 'status', style: 'margin-bottom:16px' }, team.map(([n, p, r]) => el('div', { class: 'card' }, el('span', { class: 'pill done', style: 'color:var(--accent);border-color:var(--accent)' }, p), el('h2', { style: 'margin-top:8px' }, n), el('div', { class: 'note', style: 'margin:0' }, r)))));
  root.append(el('div', { class: 'grid2eq' },
    el('div', { class: 'card' }, el('h2', {}, 'Data sources'), el('ul', { class: 'plain' },
      el('li', {}, 'BMTC GTFS community feed, pinned to one commit (timetable of 16 Nov 2026)'), el('li', {}, 'OpenStreetMap contributors (ODbL), June 2026 snapshot'), el('li', {}, 'GPS dataset CNI-22, 1 Aug 2019 (road speeds)'))),
    el('div', { class: 'card' }, el('h2', {}, 'Routes'), el('ul', { class: 'plain' },
      el('li', {}, '375-D, Banashankari to Kengeri: used to set up and tune the twin'), el('li', {}, '378, Electronic City to Kengeri: used to set up and tune the twin'), el('li', {}, '401-M (held out), Kengeri to Yeshwanthpura: transfer test only')))));
  root.append(el('div', { class: 'card', style: 'margin-top:16px' }, el('h2', {}, 'Limitations'), el('p', { class: 'sub' }, 'Read these before quoting any number from this dashboard.'),
    el('ol', { class: 'limits' }, LIMITS.map(([t, d]) => el('li', {}, el('strong', {}, t + '. '), d)))));
}
