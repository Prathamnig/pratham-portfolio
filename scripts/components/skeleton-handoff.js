/* 5. Skeleton Handoff: each grey bar stretches to its line's width and dissolves into the real text.
   It waits for the card's image to decode, with a short minimum so it never flickers. */
import { $, $$, prefs } from '../utils.js';
import { sound } from '../sound.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function handoff(card, order) {
  const img = $('.card__thumb img', card);
  await Promise.all([img ? img.decode().catch(() => {}) : null, wait(prefs.reduced ? 0 : 650 + order * 110)]);
  sound.handoff(order);
  for (const part of $$('.sk', card)) { part.classList.add('is-ready'); if (!prefs.reduced) await wait(65); }
  await wait(prefs.reduced ? 0 : 600);
  card.classList.remove('is-loading');
  card.removeAttribute('aria-busy');
}

export function initSkeletons() {
  let order = 0;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); handoff(e.target, order++ % 6); }
  }, { rootMargin: '0px 0px -10% 0px' });
  $$('.card.is-loading').forEach((c) => io.observe(c));
}
