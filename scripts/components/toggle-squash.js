/* 1. Toggle Squash: the knob squashes while pressed and springs across on release. */
import { sound } from '../sound.js';

export function setToggle(btn, on) { btn.setAttribute('aria-checked', String(on)); }

/** onChange(on, btn) runs after each flip. */
export function initToggle(btn, onChange) {
  const press = () => { if (!btn.classList.contains('is-pressed')) { btn.classList.add('is-pressed'); sound.squash(); } };
  const release = () => btn.classList.remove('is-pressed');
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') press(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'keyup', 'blur']) btn.addEventListener(ev, release);
  btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-checked') !== 'true';
    setToggle(btn, on);
    onChange(on, btn);
    sound.toggle(on);
  });
}
