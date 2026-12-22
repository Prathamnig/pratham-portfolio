/* Contact form: checks each field on blur, clears its error while typing, sends with Button to Progress. */
import { $, $$ } from '../utils.js';
import { sound } from '../sound.js';
import { dressProgress, runProgress } from './button-progress.js';

const MESSAGES = {
  name: () => 'Enter your name so I know who is writing.',
  email: (f) => f.value.trim() ? 'Check the address. It should look like name@example.com.' : 'Enter an email address so I can reply.',
  message: () => 'Write a short message first.'
};

export function initForm(form, contact) {
  const btn = $('#send-btn'), status = $('#form-status'), fields = $$('input, textarea', form);
  dressProgress(btn);
  const check = (f) => {
    const ok = f.checkValidity() && f.value.trim() !== '';
    f.toggleAttribute('aria-invalid', false);
    if (!ok) f.setAttribute('aria-invalid', 'true');
    document.getElementById(f.getAttribute('aria-describedby')).textContent = ok ? '' : MESSAGES[f.name](f);
    return ok;
  };
  for (const f of fields) {
    f.addEventListener('blur', () => { if (f.value) check(f); });
    f.addEventListener('input', () => { if (f.hasAttribute('aria-invalid')) check(f); });
  }
  let sent = false;
  addEventListener('beforeunload', (e) => { if (!sent && $('#f-msg').value.trim()) e.preventDefault(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bad = fields.filter((f) => !check(f));
    if (bad.length) { bad[0].focus(); sound.error(); return; }
    if (!contact.formEndpoint && !contact.email) {
      status.textContent = 'This form is not connected yet. Use the Roblox link instead.';
      sound.error(); return;
    }
    status.textContent = '';
    const data = Object.fromEntries(new FormData(form));
    const ok = await runProgress(btn, async () => {
      if (contact.formEndpoint) {
        const r = await fetch(contact.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
        if (!r.ok) throw new Error(`Form service answered ${r.status}`);
      } else {
        location.href = `mailto:${contact.email}?subject=${encodeURIComponent(`Message from ${data.name}`)}&body=${encodeURIComponent(`${data.message}\n\n${data.name}\n${data.email}`)}`;
      }
    });
    if (ok) {
      sent = true;
      status.textContent = contact.formEndpoint ? 'Message sent. I will reply by email.' : 'Your email app should be open with the message ready. Press send there.';
      if (contact.formEndpoint) form.reset();
    } else status.textContent = 'The message did not send. Check your connection and press Send message again.';
  });
}
