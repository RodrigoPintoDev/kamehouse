// Search, filters and sorting. Reads the form and returns the Pops to show.
import { $ } from '../lib/dom.js';
import { fold } from './catalog.js';
import { markOf } from './marks.js';

const SMALL = ['Keychain', 'Bitty Pop', 'Pocket Pop'];
const BIG = ['Multi-pack', 'Moment', 'Pop Ride', 'Pop Town'];
const KIND = {
  regular: (p) => p.line === 'Pop' && !p.finish,
  chase: (p) => p.finish === 'Chase',
  glow: (p) => p.finish === 'Glow',
  finish: (p) => p.finish && !['Chase', 'Glow'].includes(p.finish),
  exclusive: (p) => p.exclusive,
  preorder: (p) => p.preorder,
  packs: (p) => BIG.includes(p.line),
  small: (p) => SMALL.includes(p.line),
};
const byName = (a, b) => a.name.localeCompare(b.name);
const byNumber = (a, b) => (a.number ?? 1e6) - (b.number ?? 1e6);
const SORT = {
  new: (a, b) => (b.number ?? 0) - (a.number ?? 0) || byName(a, b),
  number: (a, b) => byNumber(a, b) || byName(a, b),
  name: (a, b) => byName(a, b) || byNumber(a, b),
};

const readForm = () => ({
  words: fold($('q').value).split(/\s+/).filter(Boolean),
  status: document.querySelector('[name=status]:checked').value,
  series: $('series').value,
  kind: $('kind').value,
  sort: $('sort').value,
});

/** `narrowed` says whether anything besides the Have/Want tabs is limiting the list. */
export function applyFilters(pops) {
  const { words, status, series, kind, sort } = readForm();
  const shown = pops.filter((p) => (status === 'all' || (markOf(p.id) || 'none') === status)
    && (!series || p.series === series)
    && (!kind || KIND[kind](p))
    && words.every((w) => p.text.includes(w)));
  return { shown: shown.sort(SORT[sort]), status, narrowed: Boolean(words.length || series || kind) };
}

export function clearFilters() {
  for (const id of ['q', 'series', 'kind']) $(id).value = '';
  $('q').focus();
}

export function onFilterChange(listener) {
  let typing;
  $('q').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(listener, 120); });
  $('filters').addEventListener('change', (e) => { if (e.target.id !== 'q') listener(); });
}
