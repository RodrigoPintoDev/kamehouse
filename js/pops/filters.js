// Search, filters and sorting. Reads the controls and returns the Pops to show.
import { isMainLine, sizeOf } from '../../catalog/traits.mjs';
import { $, checks, closeOnOutsideTap, esc, fold, plural } from '../lib/dom.js';
import { flagOf } from './catalog.js';
import { markOf } from './marks.js';

const looks = (pattern) => (p) => pattern.test(`${p.finish ?? ''} ${p.chaseFinish ?? ''}`);
const isLine = (line) => (p) => p.line === line;
const isSize = (size) => (p) => p.size === size || sizeOf(p.name) === size;

// Every group is [value, label, test] rows. Ticking more in one group shows more, and the groups narrow each other.
export const FINISHES = [
  ['chase', 'Chase', looks(/chase/i)],
  ['glow', 'Glow', looks(/glow/i)],
  ['flocked', 'Flocked', looks(/flocked/i)],
  ['metallic', 'Metallic', looks(/metallic/i)],
  ['chrome', 'Chrome', looks(/chrome/i)],
  ['diamond', 'Diamond', looks(/diamond/i)],
  ['pearl', 'Pearl', looks(/pearl/i)],
];
const GROUPS = {
  version: [
    ['special', 'All specials', (p) => Boolean(p.finish)],
    ...FINISHES,
    ['other', 'Other', (p) => p.finish && !FINISHES.some(([, , test]) => test(p))],
    ['regular', 'Regular', (p) => !p.finish],
  ],
  kind: [
    ['super', 'Super sized', isSize('Super sized')],
    ['jumbo', 'Jumbo', isSize('Jumbo')],
    ['deluxe', 'Deluxe', isSize('Deluxe')],
    ['diorama', 'Dioramas', isLine('Moment')],
    ['ride', 'Rides', isLine('Pop Ride')],
    ['town', 'Towns', isLine('Pop Town')],
    ['pack', 'Multi-packs', isLine('Multi-pack')],
    ['live', 'Live action', isLine('Live action')],
    ['keychain', 'Keychains', isLine('Keychain')],
    ['bitty', 'Bitty Pops', isLine('Bitty Pop')],
    ['pocket', 'Pocket Pops', isLine('Pocket Pop')],
    ['standard', 'Standard', (p) => isMainLine(p.line) && !['Super sized', 'Jumbo', 'Deluxe'].some((s) => isSize(s)(p))],
  ],
  only: [
    ['new', 'New', (p) => flagOf(p) === 'New'],
    ['preorder', 'Pre-order', (p) => p.preorder],
    ['exclusive', 'Exclusive', (p) => p.exclusive],
  ],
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
const ticked = (name) => [...document.querySelectorAll(`[name=${name}]:checked`)].map((i) => i.value);
/** One test per group with something ticked. */
const activeTests = () => Object.entries(GROUPS).flatMap(([name, rows]) => {
  const values = ticked(name);
  const tests = rows.filter(([v]) => values.includes(v)).map(([, , test]) => test);
  return tests.length ? [(p) => tests.some((test) => test(p))] : [];
});

/** `narrowed` says whether anything besides the Have/Want tabs is limiting the list. */
export function applyFilters(pops) {
  const words = fold($('q').value).split(/\s+/).filter(Boolean);
  const status = checked('status'), series = checked('series'), year = $('year').value;
  const tests = activeTests();
  const shown = pops.filter((p) => (status === 'all' || (markOf(p.id) || 'none') === status)
    && (!series || p.series === series)
    && (!year || String(p.year ?? 'none') === year)
    && tests.every((test) => test(p))
    && words.every((w) => p.text.includes(w)));
  const active = [series, year].filter(Boolean).length + Object.keys(GROUPS).reduce((sum, name) => sum + ticked(name).length, 0);
  $('filters-count').hidden = !active;
  $('filters-count').textContent = active;
  $('filters-done').textContent = `Show ${plural(shown.length, 'Pop')}`;
  return { shown: shown.sort(SORT[checked('sort')]), status, narrowed: Boolean(words.length || active) };
}

function drawGroup(name, pops) {
  const before = ticked(name);
  const rows = GROUPS[name].filter(([, , test]) => pops.some(test));
  $(name).innerHTML = checks(name, rows, before);
  $(name).parentElement.hidden = rows.length < 2;
}

/** Offers only what this collection has. */
export function drawFilters(pops) {
  for (const name of Object.keys(GROUPS)) drawGroup(name, pops);
  const years = [...new Set(pops.map((p) => p.year))].filter(Boolean).sort((a, b) => b - a);
  const options = [['', 'All'], ...years.map((y) => [y, y]), ...(pops.some((p) => !p.year) ? [['none', 'Unknown']] : [])];
  const chosen = $('year').value;
  $('year').innerHTML = options.map(([value, label]) => `<option value="${value}">${esc(label)}</option>`).join('');
  $('year').value = options.some(([value]) => String(value) === chosen) ? chosen : '';
}

export function clearFilters() {
  $('q').value = '';
  $('year').value = '';
  const all = document.querySelector('[name=series]');
  if (all) all.checked = true;
  for (const name of Object.keys(GROUPS)) for (const box of document.querySelectorAll(`[name=${name}]`)) box.checked = false;
}

export function initFilters(onChange) {
  let typing;
  closeOnOutsideTap('filters-panel');
  $('q').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(onChange, 120); });
  $('status').addEventListener('change', onChange);
  $('filters').addEventListener('change', onChange);
  $('filters-open').addEventListener('click', () => $('filters-panel').showModal());
  $('filters-clear').addEventListener('click', () => { clearFilters(); onChange(); $('filters-panel').close(); });
}
