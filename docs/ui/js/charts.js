// Shared Chart.js helpers: theme colours and lifecycle tracking.
import { cssVar } from './util.js';
const live = [];
export function track(c) { live.push(c); return c; }
export function disposeCharts() { while (live.length) { try { live.pop().destroy(); } catch (e) { /* already gone */ } } }
export const theme = () => ({ text: cssVar('--text'), muted: cssVar('--muted'), grid: cssVar('--grid'), card: cssVar('--card'), accent: cssVar('--accent'), border: cssVar('--border') });
export function axis(title, extra = {}) {
  const t = theme();
  return { title: { display: !!title, text: title, color: t.muted, font: { size: 12 } }, ticks: { color: t.muted, font: { size: 12 } }, grid: { color: t.grid }, ...extra };
}
export function chartCard(title, sub, canvas, source, height) {
  const box = document.createElement('div'); box.className = 'chartbox'; if (height) box.style.height = height + 'px'; box.append(canvas);
  const card = document.createElement('div'); card.className = 'card';
  const h = document.createElement('h2'); h.textContent = title;
  const p = document.createElement('p'); p.className = 'sub'; p.textContent = sub;
  const c = document.createElement('div'); c.className = 'cap'; c.textContent = 'Source: ' + source;
  card.append(h, p, box, c);
  return card;
}
export function legend(items) {
  const d = document.createElement('div'); d.className = 'legend';
  for (const it of items) {
    const s = document.createElement('span'); s.className = 'chip';
    const m = document.createElement('span'); m.className = 'sym'; m.style.color = it.color || 'var(--text)'; m.textContent = it.sym; m.setAttribute('aria-hidden', 'true');
    s.append(m, it.label); d.append(s);
  }
  return d;
}
