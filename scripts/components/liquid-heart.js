/* 10. Liquid Heart: liquid rises inside the heart and drops splash out, merged by the #goo SVG filter.
   Likes are remembered on this device only. They are not added to the Roblox like count. */
import { $, $$, prefs, store } from '../utils.js';
import { sound } from '../sound.js';

const read = () => { try { return JSON.parse(store.get('hearts')) || []; } catch { return []; } };

function splash(btn) {
  const goo = $('.heart__goo', btn);
  for (let i = 0; i < 11; i++) {
    const s = 6 + Math.random() * 8, a = -Math.PI / 2 + (i / 10 - 0.5) * 4.2, d = 20 + Math.random() * 17;
    const drop = document.createElement('i');
    drop.style.cssText = `width:${s}px;height:${s}px;margin:${-s / 2}px`;
    goo.append(drop);
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    drop.animate([
      { transform: 'translate(0,0) scale(1.5)' },
      { transform: `translate(${x}px,${y}px) scale(1)`, offset: 0.45, easing: 'cubic-bezier(.5,0,.75,.4)' },
      { transform: `translate(${x * 1.15}px,${y + 26}px) scale(0)` }
    ], { duration: 620 + Math.random() * 260, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => drop.remove();
  }
  $('svg', btn).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2,.7)', offset: 0.18 }, { transform: 'scale(.88,1.24)', offset: 0.42 }, { transform: 'scale(1.06,.95)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 640, easing: 'ease-out' });
}

export function initHearts() {
  const liked = new Set(read());
  $$('.heart').forEach((btn) => {
    const key = btn.dataset.heart;
    btn.setAttribute('aria-pressed', String(liked.has(key)));
    btn.addEventListener('click', () => {
      const on = !liked.has(key);
      liked[on ? 'add' : 'delete'](key);
      store.set('hearts', JSON.stringify([...liked]));
      btn.classList.toggle('is-filling', on);
      btn.setAttribute('aria-pressed', String(on));
      sound.heart(on);
      if (on && !prefs.reduced) splash(btn);
    });
  });
}
