export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Frame-rate independent lerp factor. */
export const damp = (speed, dt) => 1 - Math.exp(-speed * dt);
export const easeOut = (t) => 1 - Math.pow(1 - t, 4);

export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter((x) => x != null));
  return n;
}

/** One shared requestAnimationFrame loop for scroll, scene and magnetics. */
const jobs = new Set();
let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  for (const job of jobs) job(dt, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
export const onFrame = (fn) => { jobs.add(fn); return () => jobs.delete(fn); };

/** Saved preferences. The motion class is first set inline in index.html. */
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }
};
export { store };
export const prefs = {
  get reduced() { return document.documentElement.classList.contains('reduce-motion'); },
  setReduced(on) {
    document.documentElement.classList.toggle('reduce-motion', on);
    store.set('motion', on ? 'reduced' : 'full');
    dispatchEvent(new CustomEvent('motionchange'));
  }
};

export function toast(msg) {
  let t = $('#toast');
  if (!t) { t = el('p', { id: 'toast', class: 'sr-only', role: 'status' }); document.body.append(t); }
  t.textContent = msg;
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const t = el('textarea', { class: 'sr-only' }); t.value = text;
    document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) throw new Error('copy failed');
  }
}
