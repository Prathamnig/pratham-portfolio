/* 3. Magnetic Button: [data-magnetic] elements lean toward the cursor inside a radius.
   On touch, the button leans toward the finger while pressed. */
import { $$, damp, onFrame, prefs } from '../utils.js';
import { sound } from '../sound.js';

const RADIUS = 70, PULL = 0.32, MAX = 14;
const state = new WeakMap();
const get = (n) => { if (!state.has(n)) state.set(n, { x: 0, y: 0, tx: 0, ty: 0, near: false }); return state.get(n); };
let px = -999, py = -999, moved = false, items = [];
const active = new Set();

function aim() {
  for (const n of items) {
    const s = get(n), r = n.getBoundingClientRect();
    if (!r.width || r.bottom < -100 || r.top > innerHeight + 100) { s.tx = s.ty = 0; s.near = false; continue; }
    const cx = r.left - s.x + r.width / 2, cy = r.top - s.y + r.height / 2;
    const gapX = Math.max(0, Math.abs(px - cx) - r.width / 2), gapY = Math.max(0, Math.abs(py - cy) - r.height / 2);
    const near = Math.hypot(gapX, gapY) < RADIUS && !prefs.reduced;
    if (near && !s.near) sound.magnet();
    s.near = near;
    const lim = (v) => Math.max(-MAX, Math.min(MAX, v * PULL));
    s.tx = near ? lim(px - cx) : 0; s.ty = near ? lim(py - cy) : 0;
    if (near || s.x || s.y) active.add(n);
  }
}

export const refreshMagnetic = () => { items = $$('[data-magnetic]'); };

export function initMagnetic() {
  refreshMagnetic();
  const set = (e) => { px = e.clientX; py = e.clientY; moved = true; };
  const clear = () => { px = py = -999; moved = true; };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) set(e); }, { passive: true });
  addEventListener('pointerdown', set, { passive: true });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (e.pointerType !== 'mouse') clear(); });
  document.documentElement.addEventListener('pointerleave', clear);
  addEventListener('scroll', () => { moved = true; }, { passive: true });

  onFrame((dt) => {
    if (moved) { moved = false; aim(); }
    for (const n of active) {
      const s = get(n), k = damp(11, dt);
      s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k;
      if (!s.near && Math.hypot(s.x, s.y) < 0.1) { s.x = s.y = 0; active.delete(n); n.style.translate = ''; continue; }
      n.style.translate = `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`;
    }
  });
}
