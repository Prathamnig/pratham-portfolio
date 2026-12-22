/* Turns content.js into page elements. */
import { $, el } from './utils.js';
const C = window.CONTENT;
const nf = new Intl.NumberFormat('en'), pr = new Intl.PluralRules('en');
const count = (n, w) => [el('b', {}, nf.format(n || 0)), ` ${pr.select(Number(n || 0)) === 'one' ? w : `${w}s`}`];
const isPh = (s) => typeof s === 'string' && s.trim().startsWith('[');
/** Text node, or a marked span while it is still a placeholder. */
export const text = (s) => (isPh(s) ? el('span', { class: 'ph' }, s.trim().slice(1, -1)) : s);
const svg = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstChild; };

let heartId = 0;
function heart(game) {
  const id = `h${heartId++}`, d = 'M12 20.5C5 15.6 2.5 12 2.5 8.4 2.5 5.5 4.7 3.5 7.2 3.5c2 0 3.7 1.1 4.8 3 1.1-1.9 2.8-3 4.8-3 2.5 0 4.7 2 4.7 4.9 0 3.6-2.5 7.2-9.5 12.1Z';
  const b = svg(`<button class="heart" type="button" aria-pressed="false"><span class="heart__goo" aria-hidden="true"></span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><clipPath id="${id}"><path d="${d}"/></clipPath>
    <g clip-path="url(#${id})"><path class="heart__wave" d="M0 4q6-4 12 0t12 0 12 0 12 0v30H0Z"/></g><path d="${d}"/></svg></button>`);
  b.setAttribute('aria-label', `Like ${game.title}`); b.dataset.heart = game.url;
  return b;
}
const menuBtn = (g) => el('button', { class: 'icon-btn icon-btn--bare', type: 'button', 'data-card-menu': true, 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': `More options for ${g.title}` },
  svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3.4"/></svg>'));
const play = (g, cls) => el('a', { class: `btn ${cls}`, href: g.url, target: '_blank', rel: 'noopener', 'data-magnetic': true, 'aria-label': `Play ${g.title} on Roblox` }, 'Play');
const by = (g) => (g.studio ? [text(g.role), ' with ', el('span', { translate: 'no' }, g.studio)] : [text(g.role), ', own profile']);
const art = (g) => (g.thumb
  ? el('img', { src: g.thumb, alt: `${g.title} thumbnail`, width: 768, height: 432, loading: 'lazy', decoding: 'async', draggable: 'false' })
  : el('span', { class: 'initials', 'aria-hidden': 'true' }, g.title.split(' ').map((w) => w[0]).join('').slice(0, 2)));
const data = (g) => ({ 'data-url': g.url, 'data-name': g.title, 'data-account': g.studio ? 'studio' : 'own' });
const find = (g) => `${g.title} ${g.studio}`.toLowerCase();

/** Large gallery item: the picture, with a glass spec plate standing in front of it. */
const feature = (g) => el('div', { class: 'slot slot--feature', 'data-title': find(g) },
  el('article', { class: 'card feature is-loading', 'data-tilt': true, 'aria-busy': 'true', ...data(g) },
    el('div', { class: 'card__thumb sk' }, art(g)),
    el('div', { class: 'plate' },
      el('div', { class: 'plate__text' },
        el('h3', { class: 'card__title sk', style: '--sk-w:58%' }, el('span', { translate: 'no' }, g.title)),
        el('p', { class: 'card__role sk', style: '--sk-w:42%' }, el('span', {}, by(g))),
        el('p', { class: 'card__desc sk', style: '--sk-w:94%;--sk-y:7%' }, el('span', {}, text(g.description || '[Describe this game in one or two sentences.]')))),
      el('div', { class: 'plate__side' },
        el('p', { class: 'card__stats sk', style: '--sk-w:80%' }, el('span', {}, count(g.visits, 'visit')), el('span', {}, count(g.likes, 'like'))),
        el('div', { class: 'card__actions' }, play(g, 'btn--primary'), heart(g), menuBtn(g))))));

/** Compact list row. */
const row = (g) => el('li', { class: 'slot', 'data-title': find(g) },
  el('article', { class: 'card row is-loading', 'aria-busy': 'true', ...data(g) },
    el('div', { class: 'card__thumb sk' }, art(g)),
    el('div', { class: 'row__name' }, el('h4', { class: 'card__title sk', style: '--sk-w:70%' }, el('span', { translate: 'no' }, g.title)), el('p', { class: 'card__role sk', style: '--sk-w:52%' }, el('span', {}, by(g)))),
    el('p', { class: 'card__stats sk', style: '--sk-w:70%' }, el('span', {}, count(g.visits, 'visit'))),
    el('div', { class: 'card__actions' }, play(g, 'btn--quiet btn--small'), heart(g), menuBtn(g))));

export function render() {
  $('#hero-name').textContent = C.name;
  $('#hero-tagline').append(text(C.tagline));
  $('#about-story').append(...C.about.story.map((p) => el('p', { 'data-reveal': 'fade' }, text(p))));
  $('#about-facts').append(...C.about.facts.map((f) => el('div', {}, el('dt', {}, f.label), el('dd', {}, text(f.value)))));
  $('#portrait').append(el('div', { class: 'portrait__wall', 'aria-hidden': 'true' }),
    el('img', { src: C.about.avatar, alt: `${C.about.username}’s Roblox avatar, wearing a gold crown`, width: 420, height: 420 }),
    el('figcaption', {}, el('span', { translate: 'no' }, C.about.username), el('button', { class: 'btn btn--quiet btn--small bp', type: 'button', 'data-copy': C.contact.links[0].url, style: '--bp-h:22px' }, 'Copy profile link')));

  const sum = (k) => C.games.reduce((n, g) => n + (Number(g[k]) || 0), 0);
  $('#totals').append(...count(C.games.length, 'game'), ', ', ...count(sum('visits'), 'visit'), ' and ', ...count(sum('likes'), 'like'), '.', el('small', {}, `On my own profile and with the studios I build for. Counted ${C.statsDate}.`));
  $('#game-tabs').append(...[['all', 'All'], ['studio', 'With studios'], ['own', 'My own']].map(([k, label], i) =>
    el('button', { type: 'button', role: 'tab', 'data-filter': k, 'aria-selected': String(!i), 'aria-controls': 'game-groups', tabindex: i ? -1 : 0 }, label)));
  $('#gallery').append(...C.games.filter((g) => g.featured).map(feature));
  $('#stock').append(...C.games.filter((g) => !g.featured).map(row));

  $('#timeline').append(...C.journey.map((s) => el('li', { class: 'stop', 'data-year': isPh(s.date) ? '' : (s.date.match(/\d{4}/) || [''])[0] }, el('span', { class: 'stop__pad', 'aria-hidden': 'true' }),
    el('div', { 'data-reveal': 'flip' }, el('p', { class: 'stop__date' }, text(s.date)), el('h3', {}, text(s.title)), el('p', {}, text(s.text))))));

  $('#contact-intro').append(text(C.contact.intro));
  const links = [...C.contact.links, { label: 'Email', url: C.contact.email ? `mailto:${C.contact.email}` : '' }];
  $('#contact-links').append(...links.map((l) => el('li', {}, l.url
    ? el('a', { class: 'btn btn--quiet', href: l.url, target: l.url.startsWith('http') ? '_blank' : null, rel: 'noopener', 'data-magnetic': true }, l.label)
    : el('span', { class: 'btn is-empty' }, `${l.label}: add link`))));
  $('#footer-text').textContent = `© ${new Date().getFullYear()} ${C.name}. Not affiliated with Roblox Corporation.`;
}
