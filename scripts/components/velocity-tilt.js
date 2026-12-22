/* 9. Velocity Tilt: cards react to how FAST the cursor crosses them, then spring back.
   Touch screens have no hover, so there the scroll speed tips the cards instead. */
import { $$, clamp, onFrame, prefs } from '../utils.js';
import { scroll } from '../scroll.js';
import { sound } from '../sound.js';

const STIFF = 130, DAMP = 13, MAX = 16;
const touch = matchMedia('(hover: none)');

export function initTilt() {
  const live = new Set();
  const cards = $$('[data-tilt]').map((n) => ({ n, rx: 0, ry: 0, vx: 0, vy: 0, seen: false, lx: 0, ly: 0, t: 0, whoosh: 0 }));
  const io = new IntersectionObserver((es) => es.forEach((e) => { cards.find((c) => c.n === e.target).seen = e.isIntersecting; }));
  for (const c of cards) {
    io.observe(c.n);
    c.n.addEventListener('pointerenter', (e) => { c.lx = e.clientX; c.ly = e.clientY; c.t = e.timeStamp; });
    c.n.addEventListener('pointermove', (e) => {
      if (prefs.reduced || e.pointerType === 'touch') return;
      const dt = Math.max(4, e.timeStamp - c.t), vx = (e.clientX - c.lx) / dt, vy = (e.clientY - c.ly) / dt;   // px per ms
      c.lx = e.clientX; c.ly = e.clientY; c.t = e.timeStamp;
      // Velocity is added as an impulse to the spring.
      c.vy += clamp(vx * dt * 1.5, -90, 90); c.vx += clamp(-vy * dt * 1.5, -90, 90);
      const speed = Math.hypot(vx, vy);
      if (speed > 1.1 && e.timeStamp - c.whoosh > 420) { c.whoosh = e.timeStamp; sound.tilt(clamp(speed / 4)); }
      live.add(c);
    });
  }
  onFrame((dt) => {
    if (prefs.reduced) { for (const c of live) c.n.style.transform = ''; live.clear(); return; }
    if (touch.matches && Math.abs(scroll.vel) > 250) for (const c of cards) if (c.seen) { c.vx += clamp(scroll.vel * 0.006, -14, 14); live.add(c); }
    const h = Math.min(dt, 0.032);
    for (const c of live) {
      c.vx += (-STIFF * c.rx - DAMP * c.vx) * h; c.vy += (-STIFF * c.ry - DAMP * c.vy) * h;
      c.rx = clamp(c.rx + c.vx * h, -MAX, MAX); c.ry = clamp(c.ry + c.vy * h, -MAX, MAX);
      if (Math.abs(c.rx) + Math.abs(c.ry) + Math.abs(c.vx) + Math.abs(c.vy) < 0.08) { c.rx = c.ry = c.vx = c.vy = 0; c.n.style.transform = ''; live.delete(c); continue; }
      c.n.style.transform = `rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg)`;
    }
  });
}
