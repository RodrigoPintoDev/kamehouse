// Shared helpers for finding, building and announcing things on the page.
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
/** Lower case without accents, so searches match however they are typed. */
export const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const joined = (parts) => parts.filter(Boolean).join(', ');

/** A link to another site. `html` must already be escaped. */
export const externalLink = (href, html) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${html}</a>`;

/** Radio buttons drawn as one bar. `options` is a list of [value, label]. */
export const segments = (name, options, chosen) => options.map(([value, label]) =>
  `<label><input type="radio" name="${name}" value="${esc(value)}"${value === chosen ? ' checked' : ''}><span>${esc(label)}</span></label>`).join('');

/** Scrolls a bar sideways until its chosen button is in the middle, without moving the page. */
export function showChosen(id) {
  const bar = $(id), button = bar.querySelector(':checked')?.parentElement;
  if (!button) return;
  const at = button.getBoundingClientRect(), all = bar.getBoundingClientRect();
  bar.scrollLeft += at.left + at.width / 2 - all.left - all.width / 2;
}

/** The same, drawn as separate buttons that wrap. The first option starts chosen. */
export const chips = (name, options) => segments(name, options, options[0][0]);

/** Buttons that can be on together. */
export const checks = (name, options, chosen) => options.map(([value, label]) =>
  `<label><input type="checkbox" name="${name}" value="${esc(value)}"${chosen.includes(value) ? ' checked' : ''}><span>${esc(label)}</span></label>`).join('');

export async function copyText(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); return true; }
  catch { prompt('Copy this', text); return false; }
}

/** Opens the phone's share sheet, or copies the link on a computer. */
export async function sendLink(title, url, copied) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  copyText(url, copied);
}

/** Dialogs close with their button, with Back, or by tapping outside. */
export const closeOnOutsideTap = (id) => $(id).addEventListener('click', (e) => { if (e.target === $(id)) $(id).close(); });

/** Shows a message in place of content, or hides it when there is nothing to say. */
export function setMessage(id, html = '') {
  $(id).hidden = !html;
  $(id).innerHTML = html;
}

let timer;
export function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => $('toast').classList.remove('on'), Math.max(3500, message.length * 60));
}
