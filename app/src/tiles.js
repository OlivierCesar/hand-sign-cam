// The list of effects, one tile each: a drawing of the hand sign, the name, and how to make the sign. Used by the app and the extension menu.
import { effects } from './effects/index.js'; import { signs } from './signs/index.js';
// One small drawing per hand sign.
const HANDS = { 'crossed-fingers': 'M12 13 17 2M16 13 11 2M7 15c0-3 5-3 5 0M16 15c0-3 5-3 5 0M7 15v5c0 4 3 6 7 6s7-2 7-6v-5', 'two-index': 'M11 16V3.500M11 13.500c0-3 4-3 4 0M15 13.500c0-3 4-3 4 0M11 15c-3 0-4 1-4 3.500 0 5 3 7.500 6.500 7.500S19 24 19 19.500v-6' };
HANDS['three-up'] = 'M9 15 7.500 4M13.500 14V2.500M18 15 19.500 4M9 15c-2 1-2.500 3-2.500 5 0 4 3 6 7 6s7-2 7-6c0-2-.5-4-2.500-5M10 20c3-2 7-2 9 0';
HANDS['thumb-pinky'] = 'M8 16 3 9M20 16l5-7M8 16c0-3.500 4-3.500 4 0M12 16c0-3.500 4-3.500 4 0M16 16c0-3.500 4-3.500 4 0M8 16v4c0 4 3 6 6 6s6-2 6-6v-4';
const HOW = { 'three-up': 'Three fingers up', 'thumb-pinky': 'Thumb and pinky out', 'crossed-fingers': 'Cross your first two fingers', 'two-index': 'One index finger up, then the other' };
export function tiles(box, chosen, pick) {
  box.replaceChildren(...effects.map(e => {
    const l = document.createElement('label'), i = Object.assign(document.createElement('input'), { type: 'radio', name: 'effect', value: e.id, checked: e.id === chosen }), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(svg.namespaceURI, 'path'), d = document.createElement('div'), b = document.createElement('b'), h = document.createElement('small');
    svg.setAttribute('viewBox', '0 0 28 28'); svg.setAttribute('aria-hidden', 'true'); p.setAttribute('d', HANDS[e.sign] || ''); svg.append(p); b.textContent = e.label; h.textContent = HOW[e.sign] || signs.find(x => x.id === e.sign)?.label || ''; d.append(b, h); l.append(i, svg, d);
    i.onchange = () => pick(e.id); return l;
  }));
}
