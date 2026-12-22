// Search, filters and sorting. Reads the form and returns the Pops to show.
import { $, esc } from '../lib/dom.js';
import { fold } from './catalog.js';
import { markOf } from './marks.js';

const SMALL = ['Keychain', 'Bitty Pop', 'Pocket Pop'];
const BIG = ['Multi-pack', 'Moment', 'Pop Ride', 'Pop Town'];
// "Pop", but also lines such as "Pop Games" in collections added on the site.
const isSingle = (p) => p.line.startsWith('Pop') && !BIG.includes(p.line);
const KIND = {
  regular: (p) => isSingle(p) && !p.finish,
  chase: (p) => p.finish === 'Chase',
  glow: (p) => p.finish === 'Glow' || /glow/i.test(p.chaseFinish),
  finish: (p) => p.finish && !['Chase', 'Glow'].includes(p.finish),
  exclusive: (p) => p.exclusive,
  preorder: (p) => p.preorder,
  packs: (p) => BIG.includes(p.line),
  small: (p) => SMALL.includes(p.line),
};
const byRelease = (a, b) => b.released - a.released || (b.number ?? 0) - (a.number ?? 0);
const byName = (a, b) => a.name.localeCompare(b.name);
const byNumber = (a, b) => (a.number ?? 1e6) - (b.number ?? 1e6);
const SORT = {
  new: (a, b) => byRelease(a, b) || byName(a, b),
  old: (a, b) => !a.released - !b.released || byRelease(b, a) || byName(a, b),
  number: (a, b) => byNumber(a, b) || byName(a, b),
  name: (a, b) => byName(a, b) || byNumber(a, b),
};

const checked = (name) => document.querySelector(`[name=${name}]:checked`)?.value ?? '';
const readForm = () => ({
  words: fold($('q').value).split(/\s+/).filter(Boolean),
  status: checked('status'),
  series: checked('series'),
  year: $('year').value,
  kind: $('kind').value,
  sort: $('sort').value,
});

/** `narrowed` says whether anything besides the Have/Want tabs is limiting the list. */
export function applyFilters(pops) {
  const { words, status, series, year, kind, sort } = readForm();
  const shown = pops.filter((p) => (status === 'all' || (markOf(p.id) || 'none') === status)
    && (!series || p.series === series)
    && (!year || String(p.year ?? 'none') === year)
    && (!kind || KIND[kind](p))
    && words.every((w) => p.text.includes(w)));
  return { shown: shown.sort(SORT[sort]), status, narrowed: Boolean(words.length || series || year || kind) };
}

/** Offers only the years this collection has. */
export function drawYears(pops) {
  const years = [...new Set(pops.map((p) => p.year))].filter(Boolean).sort((a, b) => b - a);
  const options = [['', 'Any year'], ...years.map((y) => [y, y]), ...(pops.some((p) => !p.year) ? [['none', 'Year unknown']] : [])];
  const chosen = $('year').value;
  $('year').innerHTML = options.map(([value, label]) => `<option value="${value}">${esc(label)}</option>`).join('');
  $('year').value = options.some(([value]) => String(value) === chosen) ? chosen : '';
}

export function clearFilters() {
  for (const id of ['q', 'year', 'kind']) $(id).value = '';
  const everySeries = document.querySelector('[name=series]');
  if (everySeries) everySeries.checked = true;
  $('q').focus();
}

export function onFilterChange(listener) {
  let typing;
  $('q').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(listener, 120); });
  $('filters').addEventListener('change', (e) => { if (e.target.id !== 'q') listener(); });
}
