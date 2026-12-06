# BMTC Bus Bunching: results UI (all four stages)

A static web app that reads the compact files in `../data/`. It does not run SUMO and does not read the 983,544-row Parquet file.

## Run

1. Open a terminal in the folder that contains both `ui/` and `data/` (the `BMTC_UI_Kit` folder).
2. `python -m http.server 8000`
3. Open <http://localhost:8000/ui/>

Do not double-click `index.html`: browsers block local file reads, and the app will show a data error.

## Libraries

Chart.js 4 and Leaflet 1.9, both bundled in `vendor/`, so the app works offline. Only the map background tiles (CARTO) need internet; without it the map shows the route and buses on a plain background.

## Screens

1. Overview: KPI cards, bunching loop, CV chart, policy table, project status
2. Live Replay: map animation of the saved seed-1 run, play/pause/step, 1x to 60x, compare two policies, rule-based alerts
3. Time-Space: bus trajectories, red dots for bunched arrivals, drag to zoom
4. Policy Comparison: KPI bars with SD whiskers and seed dots, trade-off scatter, scenario heatmap, sortable table with CSV download
5. Headway Quality: headway-ratio curves and bunched share by hour
6. Simulation Validation: simulated vs timetable, GPS speeds, pipeline
7. Learned Controllers: pending panels; they fill in from `predictor_results.json` and `mappo_results.json` when real rows are added
8. About & Limitations

## Files

`index.html`, `style.css`, `js/app.js` (shell), `js/data.js` (loader), one `js/<screen>.js` per screen, `js/replaydata.js` (shared replay maths).

## Rules the UI follows

- Results are from a calibrated simulation, not measured savings. The footer says so on every screen.
- 401-M is always labelled "401-M (held out)".
- Predictor and MAPPO results are pending; no numbers for them are shown.
- The replay is a saved run (seed 1), not live. Alerts are rule-based from logged headways, not the ML predictor.
- When real MAPPO rows are added they appear as extra purple policies in Policy Comparison.
