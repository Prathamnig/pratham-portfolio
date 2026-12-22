/* 8. Search Expand: the icon opens into a field on focus (CSS clip-path), and closes when left empty. */
import { $ } from '../utils.js';
import { sound } from '../sound.js';

export function initSearch(root, onQuery) {
  const input = $('input', root);
  const sync = () => { root.classList.toggle('has-text', input.value !== ''); onQuery(input.value.trim()); };
  input.addEventListener('focus', () => { if (!input.value) sound.expand(true); });
  input.addEventListener('blur', () => { if (!input.value) sound.expand(false); });
  input.addEventListener('input', sync);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); if (input.value) { input.value = ''; sync(); } else input.blur(); }
  });
  return { clear() { input.value = ''; sync(); input.focus({ preventScroll: true }); } };
}
