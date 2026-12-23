// The part of the Pop dialog about your own copy. Only shows for Pops you have.
import { esc, externalLink } from '../lib/dom.js';
import { CONDITIONS, detailsOf, saveDetails } from './owned.js';

/** Finished sales are a better guide than asking prices. */
const soldLink = (p) => externalLink(`https://www.ebay.ie/sch/i.html?_nkw=${encodeURIComponent(['Funko Pop', p.name, p.number, p.finish].filter(Boolean).join(' '))}&LH_Sold=1&LH_Complete=1`, 'What it sells for');

const priceField = (name, label, value) => `<label>${label}<input class="field" name="${name}" inputmode="decimal" autocomplete="off" maxlength="9" placeholder="€" value="${value ?? ''}"></label>`;

export function ownForm(p) {
  const own = detailsOf(p.id);
  return `<form class="own" id="own">
    ${priceField('paid', 'Paid', own.paid)}${priceField('worth', 'Worth', own.worth)}
    <label>Copies<input class="field" name="count" type="number" inputmode="numeric" min="1" max="99" value="${own.count}"></label>
    <label>Condition<select class="field" name="condition"><option value="">Not set</option>${Object.entries(CONDITIONS).map(([value, label]) => `<option value="${value}"${value === own.condition ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
    <p>${soldLink(p)}</p></form>`;
}

export function initOwnForm(dialog) {
  const keep = (form) => saveDetails(form.closest('[data-id]').dataset.id, Object.fromEntries(new FormData(form)));
  dialog.addEventListener('change', ({ target }) => { if (target.form?.id === 'own') keep(target.form); });
  dialog.addEventListener('submit', (e) => { if (e.target.id === 'own') { e.preventDefault(); keep(e.target); document.activeElement?.blur(); } });
}
