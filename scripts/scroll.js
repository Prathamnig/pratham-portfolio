/* Smooth wheel scrolling, the "going inside" depth effect, and reversible reveals. */
import { $, $$, clamp, damp, onFrame, prefs, store } from './utils.js';

export const scroll = { y: scrollY, cam: scrollY, vel: 0 };
let target = scrollY, gliding = false, speed = 9;
const maxY = () => document.documentElement.scrollHeight - innerHeight;

/* ---------- eased wheel + anchor scrolling (rAF + lerp) ---------- */
function onWheel(e) {
  if (prefs.reduced || e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  const area = e.target.closest?.('textarea');
  if (area && area.scrollHeight > area.clientHeight) return;
  e.preventDefault();
  const px = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1);
  if (!gliding) target = scroll.y = scrollY;
  target = clamp(target + px, 0, maxY());
  speed = 9; gliding = true;
}

export function scrollToEl(node, slow = false) {
  const y = clamp(node.id === 'home' ? 0 : node.offsetTop, 0, maxY());
  if (prefs.reduced) { scrollTo(0, y); return; }
  scroll.y = scrollY; target = y; speed = slow ? 1.9 : 4.5; gliding = true;
}

/* ---------- depth: each section is pushed along Z from its place in the viewport ---------- */
let sections = [];
function measure() {
  sections = $$('.section').map((s) => ({ id: s.id, inner: $('.depth', s), top: s.offsetTop, h: s.offsetHeight, inTop: $('.depth', s).offsetTop, state: '' }));
}
function applyDepth() {
  const vh = innerHeight, small = innerWidth < 720;
  for (const s of sections) {
    const top = s.top - scroll.cam, bottom = top + s.h;
    let state = 'rest';
    if (prefs.reduced) state = 'rest';
    else if (top > vh * 1.1 || bottom < -vh * 0.1) state = 'off';
    else {
      const enter = clamp((top - vh * 0.12) / (vh * 0.88));      // 1 = still deep inside the screen
      const exit = clamp(1 - bottom / (vh * 0.62));              // 1 = has passed the viewer
      if (enter > 0.001 || exit > 0.001) {
        const z = -(small ? 340 : 620) * enter * enter + (small ? 220 : 460) * exit * exit;
        s.inner.style.transformOrigin = `50% ${(vh / 2 - top - s.inTop).toFixed(1)}px`;
        s.inner.style.transform = `perspective(1100px) translate3d(0,0,${z.toFixed(1)}px)`;
        s.inner.style.opacity = (1 - Math.pow(exit, 1.6)).toFixed(3);
        state = 'moving';
      }
    }
    if (state !== 'moving' && s.state !== state) { s.inner.style.transform = s.inner.style.opacity = s.inner.style.transformOrigin = ''; }
    s.state = state;
  }
  const hero = $('#hero-copy'), out = clamp(scroll.cam / (vh * 0.5));
  hero.style.opacity = 1 - out;
  hero.style.transform = prefs.reduced || !out ? '' : `perspective(900px) translate3d(0,0,${(out * 260).toFixed(1)}px)`;
  hero.style.visibility = out >= 1 ? 'hidden' : '';
  const root = document.documentElement;
  root.classList.toggle('past-hero', scroll.cam > vh * 0.55);
  // The lights come up while the Journey section fills the screen.
  const j = sections.find((s) => s.id === 'journey');
  root.classList.toggle('is-day', j.top - scroll.cam < vh * 0.55 && j.top + j.h - scroll.cam > vh * 0.45);
  $('#scrim').style.opacity = (clamp((scroll.cam - vh * 0.7) / (vh * 0.9)) * 0.25).toFixed(3);

  const line = $('#timeline');
  if (line) {
    const r = line.getBoundingClientRect();
    if (r.top < vh * 1.2 && r.bottom > -vh * 0.2) {
      const mark = vh * 0.62;
      line.style.setProperty('--fill', clamp((mark - r.top) / r.height).toFixed(4));
      let year = '';
      for (const li of line.children) {
        const reached = li.getBoundingClientRect().top < mark;
        li.classList.toggle('is-reached', reached);
        if (reached && li.dataset.year) year = li.dataset.year;
        if (!year && li.dataset.year) year = li.dataset.year;
      }
      setYear(year);
    }
  }
}

/* The pinned year swaps upward when time moves forward and downward on the way back. */
let shownYear = '';
function setYear(y) {
  if (y === shownYear) return;
  const box = $('#year'), up = y > shownYear ? 1 : -1, old = [...box.children], first = !shownYear;
  const next = document.createElement('span');
  next.textContent = y; shownYear = y;
  if (first || prefs.reduced) { box.replaceChildren(next); return; }
  box.append(next);
  const o = { duration: 300, easing: 'cubic-bezier(.23,1,.32,1)' };
  const enter = next.animate([{ transform: `translateY(${up * 45}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], o);
  for (const n of old) n.animate([{ opacity: getComputedStyle(n).opacity }, { transform: `translateY(${up * -45}%)`, opacity: 0 }], { ...o, duration: 220, fill: 'forwards' });
  enter.onfinish = () => { if (shownYear === y) box.replaceChildren(next); };
}

/* ---------- reveal down, un-reveal up ---------- */
let io;
export function watchReveals(root = document) {
  io ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) e.target.classList.add('is-in');
      // It left through the BOTTOM edge, so the visitor is scrolling up: play it in reverse.
      else if (e.boundingClientRect.top > innerHeight * 0.5) e.target.classList.remove('is-in');
      // It left through the top: keep it revealed for the way back.
      else e.target.classList.add('is-in');
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal]', root).forEach((n) => io.observe(n));
}

export function initScroll({ onSection }) {
  measure();
  new ResizeObserver(measure).observe($('#main'));
  addEventListener('resize', measure);
  addEventListener('wheel', onWheel, { passive: false });
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => { gliding = false; }, { passive: true, capture: true });

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-scroll], .skip-link');
    if (!a) return;
    const node = $(a.getAttribute('href'));
    e.preventDefault();
    scrollToEl(node);
    history.replaceState(null, '', a.getAttribute('href'));
    if (e.detail === 0) { const h = $('h1, h2', node); h.tabIndex = -1; h.focus({ preventScroll: true }); }
  });

  let current = '';
  const all = $$('main > section');
  onFrame((dt) => {
    if (gliding) {
      scroll.y += (target - scroll.y) * damp(speed, dt);
      if (Math.abs(target - scroll.y) < 0.6) { scroll.y = target; gliding = false; }
      scrollTo(0, scroll.y);
    } else scroll.y = scrollY;
    const before = scroll.cam;
    scroll.cam += (scroll.y - scroll.cam) * (prefs.reduced ? 1 : damp(14, dt));
    if (Math.abs(scroll.y - scroll.cam) < 0.1) scroll.cam = scroll.y;
    scroll.vel = (scroll.cam - before) / dt;
    applyDepth();

    let id = all[0].id;
    for (const s of all) if (s.offsetTop <= scroll.y + innerHeight * 0.45) id = s.id;
    if (scroll.y >= maxY() - 4 && maxY() > 0) id = all.at(-1).id;
    if (id !== current) { current = id; onSection(id); }
  });
  watchReveals();
}
