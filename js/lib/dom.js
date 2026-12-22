// Shared helpers for finding, building and announcing things on the page.
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const joined = (parts) => parts.filter(Boolean).join(', ');

/** A link to another site. `html` must already be escaped. */
export const externalLink = (href, html) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${html}</a>`;

/** Radio buttons drawn as one bar. `options` is a list of [value, label]. */
export const segments = (name, options, chosen) => options.map(([value, label]) =>
  `<label><input type="radio" name="${name}" value="${esc(value)}"${value === chosen ? ' checked' : ''}><span>${esc(label)}</span></label>`).join('');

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
  timer = setTimeout(() => $('toast').classList.remove('on'), 3500);
}
