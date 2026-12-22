import { $, $$, copyText, el, prefs, store, toast } from './utils.js';
import { sound } from './sound.js';
import { render } from './render.js';
import { initScroll, scrollToEl } from './scroll.js';
import { initToggle, setToggle } from './components/toggle-squash.js';
import { initHold } from './components/hold-to-confirm.js';
import { initMagnetic } from './components/magnetic.js';
import { initPill, initTabs } from './components/tab-pill.js';
import { initSkeletons } from './components/skeleton-handoff.js';
import { dressProgress, runProgress } from './components/button-progress.js';
import { openMenu } from './components/origin-menu.js';
import { initSearch } from './components/search-expand.js';
import { initTilt } from './components/velocity-tilt.js';
import { initHearts } from './components/liquid-heart.js';
import { initForm } from './components/contact-form.js';

const root = document.documentElement;
render();

/* ---------- navigation pill follows the current section ---------- */
const nav = initPill($('#nav'));
initScroll({
  onSection(id) {
    const i = nav.items.findIndex((a) => a.hash === `#${id}`);
    nav.items.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    nav.select(i, { silent: true });
  }
});
$('#nav').addEventListener('click', (e) => { const i = nav.items.indexOf(e.target); if (i >= 0) sound.glide(1); });

/* ---------- sound + settings ---------- */
const setSound = (on) => { sound.set(on); setToggle($('[data-toggle="sound"]'), on); };
setToggle($('[data-toggle="sound"]'), sound.on);
initToggle($('[data-toggle="sound"]'), setSound);

$('#settings-btn').addEventListener('click', (event) => {
  const row = (label, hint, on, change) => {
    const id = `set-${label.toLowerCase()}`;
    const t = el('button', { class: 'toggle', type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-labelledby': id }, el('span', { class: 'toggle__knob' }));
    initToggle(t, change);
    return el('div', { class: 'pop__row' }, el('div', {}, el('span', { id }, label), el('small', {}, hint)), t);
  };
  openMenu({ event, trigger: event.currentTarget, label: 'Settings', content: el('div', {},
    row('Motion', 'Turn off for a still page with simple fades.', !prefs.reduced, (on) => prefs.setReduced(!on)),
    row('Sound', 'Short sounds when you press things.', sound.on, setSound)) });
});

/* ---------- games: tabs + search share one filter ---------- */
const view = { account: 'all', query: '' };
const gallery = $('#gallery');
function filterGames() {
  const q = view.query.toLowerCase();
  let shown = 0, big = 0, small = 0;
  for (const slot of $$('.slot')) {
    const ok = (view.account === 'all' || view.account === $('.card', slot).dataset.account) && slot.dataset.title.includes(q);
    slot.hidden = !ok;
    if (ok) { shown++; if (slot.classList.contains('slot--feature')) big++; else small++; }
  }
  gallery.hidden = $('#gallery-nav').hidden = !big;
  $('#more').hidden = !small;
  $('#more-title').hidden = !big;
  $('#games-empty').hidden = shown > 0;
  $('#empty-term').textContent = view.query;
  $('#games-count').textContent = `${shown} ${shown === 1 ? 'game' : 'games'} shown`;
  gallery.scrollLeft = 0; syncSteps();
}
const FILTERS = ['all', 'studio', 'own'];
initTabs($('#game-tabs'), (tab) => {
  view.account = tab.dataset.filter; filterGames();
  const u = new URL(location.href);                       // the chosen tab is part of the link
  if (view.account === 'all') u.searchParams.delete('games'); else u.searchParams.set('games', view.account);
  history.replaceState(null, '', u);
}, FILTERS.indexOf(new URLSearchParams(location.search).get('games')));
const search = initSearch($('#game-search'), (q) => { if (q !== view.query) { view.query = q; filterGames(); } });
$('#empty-clear').addEventListener('click', () => search.clear());

/* ---------- gallery paddles and arrow keys ---------- */
function syncSteps() {
  const max = gallery.scrollWidth - gallery.clientWidth;
  $('[data-step="-1"]').disabled = gallery.scrollLeft < 8;
  $('[data-step="1"]').disabled = gallery.scrollLeft > max - 8;
}
function step(dir) {
  const w = $('.slot:not([hidden])', gallery).offsetWidth + 28;
  gallery.scrollBy({ left: dir * w, behavior: prefs.reduced ? 'auto' : 'smooth' });
  sound.glide(dir);
}
$$('[data-step]').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step))));
gallery.addEventListener('scroll', syncSteps, { passive: true });
gallery.addEventListener('keydown', (e) => {
  const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (d && e.target === gallery) { e.preventDefault(); step(d); }
});
new ResizeObserver(syncSteps).observe(gallery);

/* ---------- card menu: from the dots button, or right-click anywhere on a card ---------- */
function cardMenu(event, card, trigger) {
  const { url, name } = card.dataset;
  openMenu({ event, trigger, label: `Options for ${name}`, items: [
    { label: 'Play on Roblox', href: url },
    { label: 'Copy game link', run: () => copyText(url).then(() => { sound.done(); toast('Game link copied'); }, () => sound.error()) },
    ...(navigator.share ? [{ label: 'Share', run: () => navigator.share({ title: name, url }).catch(() => {}) }] : [])
  ] });
}
$('#game-groups').addEventListener('click', (e) => { const b = e.target.closest('[data-card-menu]'); if (b) cardMenu(e, b.closest('.card'), b); });
$('#game-groups').addEventListener('contextmenu', (e) => {
  const card = e.target.closest('.card');
  if (card && !e.target.closest('a')) { e.preventDefault(); cardMenu(e, card, $('[data-card-menu]', card)); }
});

/* ---------- copy links ---------- */
$$('[data-copy]').forEach((b) => {
  dressProgress(b);
  b.addEventListener('click', async () => toast(await runProgress(b, () => copyText(b.dataset.copy)) ? 'Link copied' : 'Could not copy. Use the Roblox link in Contact instead.'));
});

initMagnetic(); initSkeletons(); initTilt(); initHearts();
initForm($('#contact-form'), window.CONTENT.contact);

/* ---------- 3D scene, loaded last so the page is usable without it ---------- */
let scene = { setCharge() {}, ignite() {}, setFinish() {} };

/* ---------- finish picker: repaints the car, the lamps and the page ---------- */
const NAMES = { cream: ['Cream leather', '#e6d5b4'], pearl: ['Pearl white', '#f6f4ef'], oxblood: ['Oxblood', '#6d141d'], green: ['Racing green', '#174735'] };
const showFinish = () => { $('#finish-name').textContent = NAMES[root.dataset.finish][0]; };
$('#finish').append(...Object.entries(NAMES).map(([id, [label, c]]) => {
  const input = el('input', { type: 'radio', name: 'finish', value: id, 'aria-label': label });
  input.checked = root.dataset.finish === id;
  input.addEventListener('change', () => { root.dataset.finish = id; store.set('finish', id); scene.setFinish(id); showFinish(); sound.finish(); });
  return el('label', { class: 'swatch', style: `--c:${c}` }, input, el('i', { 'aria-hidden': 'true' }));
}));
showFinish();

initHold($('#hold-dive'), { onProgress: (p) => scene.setCharge(p), onDone: () => { scene.ignite(); setTimeout(() => scrollToEl($('#about'), true), prefs.reduced ? 0 : 420); } });

const giveUp = setTimeout(() => root.classList.remove('scene-pending'), 5000);
try {
  const { initScene } = await import('./scene/scene.js');
  scene = await initScene(window.CONTENT.name);
  scene.setFinish(root.dataset.finish, true);
  root.classList.add('scene-ready');
} catch (err) {
  console.warn('3D scene is off, using the CSS title instead.', err);
  $('#scene').hidden = true;
}
clearTimeout(giveUp);
root.classList.remove('scene-pending');
