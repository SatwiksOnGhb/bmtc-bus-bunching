// Placeholder screens for stages 2-4. They contain no data and no metrics.
import { el } from './util.js';
export const SCREENS = [
  { id: 'overview',   label: 'Overview',            stage: 1 },
  { id: 'replay',     label: 'Live Replay',         stage: 3, about: 'Saved-run map animation with playback controls, side-by-side policy comparison and rule-based alerts.' },
  { id: 'timespace',  label: 'Time-Space',          stage: 3, about: 'Bus trajectories over clock time and stop index; touching lines show bunching.' },
  { id: 'policies',   label: 'Policy Comparison',   stage: 2, about: 'KPI bars with seed spread, trade-off scatter, scenario heatmap and sortable table.' },
  { id: 'headways',   label: 'Headway Quality',     stage: 2, about: 'Headway-ratio distributions and bunched share by hour.' },
  { id: 'validation', label: 'Simulation Validation', stage: 2, about: 'Simulated vs timetable trip time, GPS road speeds and the digital-twin pipeline.' },
  { id: 'learned',    label: 'Learned Controllers', stage: 4, about: 'Bunching predictor and MAPPO controller panels. These stay in a pending state until real result rows exist.' },
  { id: 'about',      label: 'About & Limitations', stage: 4, about: 'Team, course, data sources and every known limitation of the simulation.' },
];
export function renderStub(root, screen) {
  root.append(el('h1', {}, screen.label),
    el('div', { class: 'card stub' }, el('h2', {}, `Planned for Stage ${screen.stage}`), el('p', { class: 'sub' }, screen.about),
      el('p', { class: 'note' }, 'This screen is not built yet. Say "next" after reviewing the earlier stage.')));
}
