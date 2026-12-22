/* 2. Hold to Confirm: fills while held (mouse, touch, Space or Enter), drains if released early. */
import { clamp, onFrame } from '../utils.js';
import { sound } from '../sound.js';

export function initHold(btn, { onProgress = () => {}, onDone }) {
  const need = Number(btn.dataset.hold) / 1000;
  let holding = false, p = 0, fired = false, stop = null;

  const tick = (dt) => {
    p = clamp(p + (holding ? dt / need : -dt * 3.2));
    btn.style.setProperty('--hold', p.toFixed(3));
    onProgress(p);
    if (holding) sound.holdLevel(p);
    if (p >= 1 && holding) { fire(); return; }
    if (!holding && p === 0) { stop(); stop = null; }
  };
  const start = () => { if (holding) return; holding = true; fired = false; sound.holdStart(); stop ??= onFrame(tick); };
  const end = () => { if (!holding) return; holding = false; sound.holdStop(); };
  const fire = () => { fired = true; end(); sound.holdDone(); navigator.vibrate?.(20); onDone(); };

  btn.addEventListener('pointerdown', (e) => { if (e.button === 0) { btn.setPointerCapture(e.pointerId); start(); } });
  for (const ev of ['pointerup', 'pointercancel', 'blur']) btn.addEventListener(ev, end);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  const isKey = (e) => e.key === ' ' || e.key === 'Enter';
  btn.addEventListener('keydown', (e) => { if (isKey(e)) { e.preventDefault(); if (!e.repeat) start(); } });
  btn.addEventListener('keyup', (e) => { if (isKey(e)) { e.preventDefault(); end(); } });
  // Screen readers send a click with no press behind it: treat that as confirmed.
  btn.addEventListener('click', (e) => { if (e.detail === 0 && !holding && !fired && p === 0) fire(); });
}
