/* 4. Tab Pill Glide: a coloured copy of the labels is clipped to a pill.
   Moving the clip slides the pill and recolours the text under it. */
import { $$, el } from '../utils.js';
import { sound } from '../sound.js';

export function initPill(root) {
  const items = $$(':scope > a, :scope > button', root);
  root.append(el('span', { class: 'glide__top', 'aria-hidden': 'true' }, items.map((i) => el('span', {}, i.textContent))));
  let index = -1;
  const place = () => {
    const n = items[Math.max(0, index)];
    root.style.setProperty('--l', `${n.offsetLeft}px`);
    root.style.setProperty('--r', `${root.clientWidth - n.offsetLeft - n.offsetWidth}px`);
  };
  const select = (i, { silent = false, instant = false } = {}) => {
    if (i === index) return;
    if (instant) root.classList.remove('is-live');
    root.dataset.dir = i > index ? 'right' : 'left';
    if (index >= 0) { if (!instant) { void root.offsetWidth; root.classList.add('is-live'); } if (!silent) sound.glide(i - index); }
    index = i; place();
  };
  new ResizeObserver(() => { root.classList.remove('is-live'); if (index >= 0) place(); }).observe(root);
  return { items, select };
}

/** Accessible tablist: arrow keys, Home and End move between tabs. */
export function initTabs(root, onSelect, start = 0) {
  const { items, select } = initPill(root);
  const go = (i, focus) => {
    items.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    if (focus) items[i].focus();
    select(i, { instant: focus }); onSelect(items[i]);   // arrow keys jump, clicks glide
  };
  items.forEach((b, i) => {
    b.addEventListener('click', () => go(i));
    b.addEventListener('keydown', (e) => {
      const to = { ArrowRight: (i + 1) % items.length, ArrowLeft: (i - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); go(to, true); }
    });
  });
  if (start > 0) go(start); else select(0, { silent: true });
}
