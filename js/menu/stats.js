// The Stats page: a card per collection with its series and specials, then years and duplicates.
import { $, esc, plural } from '../lib/dom.js';
import { allPops } from '../pops/catalog.js';
import { FINISHES } from '../pops/filters.js';
import { shortSeriesName } from '../pops/franchises.js';
import { markOf } from '../pops/marks.js';
import { detailsOf, money } from '../pops/owned.js';

const marked = (list, mark) => list.filter((p) => markOf(p.id) === mark);
const bar = (part) => `<i><i style="width:${part * 100}%"></i></i>`;
const row = (name, text, part) => `<li class="stat"><span>${esc(name)}</span><b>${text}</b>${bar(part)}</li>`;
const list = (title, rows, tag) => (rows.length ? `<${tag}>${title}</${tag}><ul>${rows.join('')}</ul>` : '');

/** Groups with how many you have of each. The ones you have most of come first. */
const progress = (groups) => groups.map(([name, pops]) => [name, marked(pops, 'have').length, pops.length]).filter(([, , of]) => of)
  .sort((a, b) => b[1] - a[1] || b[2] - a[2]).map(([name, have, of]) => row(name, `${have} of ${of}`, have / of));

function collection([name, pops]) {
  const have = marked(pops, 'have').length;
  const series = [...Map.groupBy(pops, shortSeriesName)];
  const specials = FINISHES.map(([, label, test]) => [label, pops.filter(test)]).filter(([, list]) => marked(list, 'have').length);
  return `<details class="collection"${have ? ' open' : ''}><summary><span>${esc(name)}</span><b>${have} of ${pops.length}</b>${bar(have / pops.length)}</summary>
    ${list('Series', series.length > 1 ? progress(series) : [], 'h3')}${list('Specials', progress(specials), 'h3')}</details>`;
}

function years(mine) {
  const groups = [...Map.groupBy(mine.filter((p) => p.year), (p) => p.year)].sort(([a], [b]) => b - a);
  const most = Math.max(...groups.map(([, { length }]) => length));
  return groups.map(([year, { length }]) => row(String(year), length, length / most));
}

const copies = (p) => detailsOf(p.id).count;
const value = (pops, times = () => 1) => pops.reduce((total, p) => total + (p.price ?? 0) * times(p), 0);

export function showStats() {
  const pops = allPops(), mine = marked(pops, 'have'), wanted = marked(pops, 'want');
  const worth = value(mine, copies), cost = value(wanted);
  const figures = [['Have', mine.length, worth], ['Want', wanted.length, cost]];
  const extra = mine.filter((p) => copies(p) > 1).map((p) => `<li class="stat"><span>${esc(p.name)}${p.number ? ` #${p.number}` : ''}</span><b>${copies(p)}</b></li>`);
  $('stats').innerHTML = `<dl class="figures">${figures.map(([label, n, price]) => `<div><dt>${label}</dt><dd>${n}</dd>${price ? `<dd class="price">About ${money(price)}</dd>` : ''}</div>`).join('')}</dl>
    <h2>Collections</h2>${[...Map.groupBy(pops, (p) => p.franchise)].map(collection).join('')}
    ${list('Yours by year', years(mine), 'h2')}${list('More than one', extra, 'h2')}`;
  const unpriced = [...mine, ...wanted].filter((p) => !p.price).length;
  $('stats-note').textContent = (worth || cost) && unpriced ? `${plural(unpriced, 'Pop')} without a shop price, not counted` : '';
}
