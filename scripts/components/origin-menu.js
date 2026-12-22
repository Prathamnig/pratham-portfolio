/* 7. Origin-Aware Menu: grows out of the exact point that was clicked. */
import { $, $$, clamp, el, prefs } from '../utils.js';
import { sound } from '../sound.js';

let open = null;

export function closeMenu({ restore = true } = {}) {
  if (!open) return;
  const { pop, trigger, off } = open; open = null;
  off.abort();
  trigger?.setAttribute('aria-expanded', 'false');
  if (restore) trigger?.focus({ preventScroll: true });
  sound.close();
  if (prefs.reduced) return pop.remove();
  pop.classList.add('is-closing');          // a transition, so closing mid-open reverses from where it is
  setTimeout(() => pop.remove(), 170);
}

/** items: [{label, href?, run?}] for a menu, or `content`: a node for a dialog. */
export function openMenu({ event, trigger, items, content, label }) {
  if (open) { const same = open.trigger === trigger && event.type !== 'contextmenu'; closeMenu({ restore: same }); if (same) return; }
  // Keyboard clicks have no pointer position, so grow from the trigger's centre instead.
  let { clientX: x, clientY: y } = event;
  if (!x && !y) { const r = trigger.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }

  const pop = el('div', { class: 'pop', role: items ? 'menu' : 'dialog', 'aria-label': label, tabindex: -1 },
    content ?? items.map((i) => el(i.href ? 'a' : 'button', { class: 'pop__item', role: 'menuitem', tabindex: -1, href: i.href, type: i.href ? null : 'button',
      target: i.href ? '_blank' : null, rel: i.href ? 'noopener' : null, onclick: () => { closeMenu(); i.run?.(); } }, i.label)));
  $('#layer').append(pop);
  const w = pop.offsetWidth, h = pop.offsetHeight, pad = 12;
  const left = clamp(x + w + pad > innerWidth ? x - w : x, pad, Math.max(pad, innerWidth - w - pad));
  const top = clamp(y + h + pad > innerHeight ? y - h : y, pad, Math.max(pad, innerHeight - h - pad));
  pop.style.cssText = `left:${left}px;top:${top}px;--ox:${x - left}px;--oy:${y - top}px`;

  // Opened from the keyboard: no animation, it is just there.
  if (event.detail === 0 && event.type !== 'contextmenu') pop.classList.add('is-open');
  else { void pop.offsetWidth; pop.classList.add('is-animated', 'is-open'); }

  const off = new AbortController(), on = (t, ev, fn, o = {}) => t.addEventListener(ev, fn, { signal: off.signal, ...o });
  open = { pop, trigger, off };
  trigger?.setAttribute('aria-expanded', 'true');
  sound.open();

  const stops = () => $$('button, a[href]', pop);
  if (event.detail === 0 || !items) stops()[0]?.focus({ preventScroll: true }); else pop.focus({ preventScroll: true });
  on(pop, 'keydown', (e) => {
    const list = stops(), at = list.indexOf(document.activeElement);
    const move = (i) => { e.preventDefault(); list[(i + list.length) % list.length].focus(); };
    if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); }
    else if (e.key === 'ArrowDown') move(at + 1);
    else if (e.key === 'ArrowUp') move(at < 0 ? -1 : at - 1);
    else if (e.key === 'Home') move(0);
    else if (e.key === 'End') move(-1);
    else if (e.key === 'Tab') { if (items) { e.preventDefault(); closeMenu(); } else move(e.shiftKey ? at - 1 : at + 1); }
  });
  on(document, 'pointerdown', (e) => { if (!pop.contains(e.target) && !trigger?.contains(e.target)) closeMenu({ restore: false }); }, { capture: true });
  const startY = scrollY;
  on(window, 'scroll', () => { if (Math.abs(scrollY - startY) > 60) closeMenu({ restore: false }); }, { passive: true });
  on(window, 'resize', () => closeMenu({ restore: false }));
}
