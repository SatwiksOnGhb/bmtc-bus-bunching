// Screen 7: Learned Controllers. Pending until real rows exist; never invents values.
import { el, fmtCV, fmtPct, fmtSec, fmtOr, routeLabel, scenarioLabel, POLICY } from './util.js';

function pendingCard(title, owner, note, headers, expected) {
  return el('div', { class: 'card pending-card' },
    el('span', { class: 'pill pending' }, 'Awaiting Part 3 results'), el('h2', { style: 'margin-top:8px' }, title),
    el('p', { class: 'sub' }, note), el('div', { class: 'note', style: 'margin:0 0 10px' }, expected),
    el('div', { style: 'overflow-x:auto' }, el('table', { class: 'tbl' }, el('thead', {}, el('tr', {}, headers.map(h => el('th', { scope: 'col' }, h)))), el('tbody', {}, el('tr', {}, el('td', { colspan: String(headers.length), class: 'empty' }, 'No results yet. Nothing is shown until real rows arrive.'))))));
}
const hasRows = j => j && j.status !== 'pending' && Array.isArray(j.rows) && j.rows.length > 0;
const fmtFor = k => (k === 'headway_cv' ? fmtCV : k.endsWith('_pct') ? fmtPct : k.endsWith('_s') ? fmtSec : k === 'horizon_k_stops' ? (v => v + ' stops') : (['precision', 'recall', 'f1', 'pr_auc'].includes(k) ? (v => v.toFixed(3)) : (v => String(v))));
function nice(k, v) {
  if (k === 'route') return routeLabel(v); if (k === 'condition') return scenarioLabel(v); if (k === 'policy' && POLICY[v]) return POLICY[v].label;
  if (typeof v === 'number') return fmtOr(v, fmtFor(k)); return v == null ? '—' : String(v);
}
function resultCard(title, json) {
  const keys = Object.keys(json.schema);
  return el('div', { class: 'card' }, el('h2', {}, title), el('p', { class: 'sub' }, `${json.rows.length} result rows, rendered from the file's schema.`),
    el('div', { style: 'overflow-x:auto' }, el('table', { class: 'tbl' }, el('thead', {}, el('tr', {}, keys.map(k => el('th', { scope: 'col' }, k.replace(/_/g, ' '))))),
      el('tbody', {}, json.rows.map(r => el('tr', {}, keys.map(k => el('td', {}, nice(k, r[k])))))))));
}

export function renderLearned(root, state, data) {
  const p = data.predictor, m = data.mappo;
  const done = hasRows(p) && hasRows(m);
  root.append(el('h1', {}, 'Learned Controllers'),
    el('p', { class: 'lede' }, done
      ? 'Results of the bunching predictor and the MAPPO holding controller, on test seeds 101 to 103 in the calibrated simulation. 401-M (held out) was never used for training or tuning. These are simulation results, not measured real-world savings.'
      : 'The bunching predictor and the MAPPO holding controller are being built in Part 3. This screen shows their results the moment real rows are added to the data files, with no code changes. Until then it shows no numbers.'));
  const grid = el('div', { class: 'grid2eq' });
  grid.append(hasRows(p) ? resultCard('Bunching Predictor', p)
    : pendingCard('Bunching Predictor', p.owner, 'Predicts which buses will bunch a few stops ahead, from the same logged features the rule-based policies see.', ['Model', 'Horizon', 'Split', 'Precision', 'Recall', 'F1', 'PR-AUC'], 'Expected: threshold rule, LightGBM, LSTM and TCN, each at 3, 5 and 8 stops ahead.'));
  grid.append(hasRows(m) ? resultCard('MAPPO Controller', m)
    : pendingCard('MAPPO Controller', m.owner, 'A multi-agent controller that learns how long each bus should hold at each stop.', ['Policy', 'Route', 'Scenario', 'Headway CV', 'Bunched < 20%', 'Mean wait', 'Mean trip time', 'Mean hold'], 'Expected: MAPPO with predictions, MAPPO without predictions and IPPO, compared with the four rule-based policies.'));
  root.append(grid);
  if (done) {
    root.append(el('div', { class: 'card', style: 'margin-top:16px' }, el('h2', {}, 'How to read these results'),
      el('ul', { class: 'plain' },
        el('li', {}, 'MAPPO sharply reduces bunching and headway variation compared with no control and the schedule policy. On the two trained routes it is close to, and often slightly better than, the two-headway rule on headway CV.'),
        el('li', {}, 'The two-headway rule gives lower passenger waiting than MAPPO in every case, and on the held-out route 401-M it is clearly better on headway CV as well. MAPPO did not generalise to the unseen route.'),
        el('li', {}, 'MAPPO with predictions and MAPPO without predictions are within noise of each other, so the predictor did not measurably help the controller.'),
        el('li', {}, 'On route 378 every holding policy increases total passenger waiting compared with no control. No savings claim is made for that route.'),
        el('li', {}, 'IPPO (no centralised critic) performs about the same as MAPPO, so the centralised critic did not give a clear gain here.'),
        el('li', {}, 'MAPPO, its ablations and IPPO were evaluated on 3 seeds (the rule-based policies on 8).'))));
    return;
  }
  root.append(el('div', { class: 'card', style: 'margin-top:16px' }, el('h2', {}, 'What will change when results arrive'),
    el('ul', { class: 'plain' }, el('li', {}, 'The two panels above fill in from predictor_results.json and mappo_results.json.'),
      el('li', {}, 'MAPPO appears as an extra policy, in purple, in the Policy Comparison charts, table and heatmap.'),
      el('li', {}, 'Until then the replay and charts stay rule-based only.'))));
}
