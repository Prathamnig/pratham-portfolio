/* 6. Button to Progress: button -> circle with a progress ring -> check -> button. */
import { $, onFrame, prefs } from '../utils.js';
import { sound } from '../sound.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function dressProgress(btn) {
  const label = btn.textContent;
  btn.innerHTML = `<span class="bp__bg" aria-hidden="true"></span><span class="bp__label"></span>
    <svg class="bp__ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="14" pathLength="100"/></svg>
    <svg class="bp__check" viewBox="0 0 24 24" aria-hidden="true"><path d="m4.5 12.5 5 5 10-11"/></svg>`;
  $('.bp__label', btn).textContent = label;
}

/** Runs task() while the ring fills. The ring eases toward 90% and only completes when the task does. */
export async function runProgress(btn, task) {
  if (btn.dataset.state) return false;
  btn.dataset.state = 'busy'; btn.setAttribute('aria-busy', 'true');
  sound.start();
  let p = 0, done = false;
  const stop = onFrame((dt) => { p += ((done ? 1 : 0.9) - p) * (1 - Math.exp(-dt * (done ? 14 : 2.6))); btn.style.setProperty('--p', p.toFixed(3)); });
  let ok = true;
  try { await Promise.all([task(), wait(prefs.reduced ? 0 : 900)]); done = true; await wait(prefs.reduced ? 0 : 260); }
  catch (err) { ok = false; console.warn(err); }
  stop(); btn.removeAttribute('aria-busy');
  if (ok) { btn.dataset.state = 'done'; sound.done(); await wait(1500); } else sound.error();
  delete btn.dataset.state; btn.style.setProperty('--p', 0);
  return ok;
}
