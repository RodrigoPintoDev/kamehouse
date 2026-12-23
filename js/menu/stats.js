// The Stats page: how far each collection is, what it cost, and what is in it.
import { $, esc, plural } from '../lib/dom.js';
import { allPops } from '../pops/catalog.js';
import { FINISHES } from '../pops/filters.js';
import { seriesName } from '../pops/franchises.js';
import { markOf } from '../pops/marks.js';
import { detailsOf, money } from '../pops/owned.js';

const count = (list, keyOf) => list.reduce((map, item) => { const key = keyOf(item); return map.set(key, (map.get(key) ?? 0) + 1); }, new Map());
const sum = (list, field) => list.reduce((total, { own }) => total + (own[field] ?? 0), 0);

const bar = (name, value, of, text = `${value} of ${of}`, extra = '') => `<li class="stat${extra}"><span>${esc(name)}</span><b>${text}</b><i><i style="width:${of ? (value / of) * 100 : 0}%"></i></i></li>`;
const block = (title, rows) => (rows.length ? `<h2>${title}</h2><ul>${rows.join('')}</ul>` : '');
/** Bars that compare with each other instead of with a total. */
const compare = (rows) => { const most = Math.max(...rows.map(([, n]) => n)); return rows.map(([name, n]) => bar(name, n, most, String(n))); };

function progressRows(pops) {
  const have = (list) => list.filter((p) => markOf(p.id) === 'have').length;
  return [...Map.groupBy(pops, (p) => p.franchise)].flatMap(([name, list]) => {
    const series = [...Map.groupBy(list, seriesName)].sort((a, b) => b[1].length - a[1].length);
    return [bar(name, have(list), list.length, undefined, ' main'), ...(series.length > 1 ? series.map(([s, of]) => bar(s, have(of), of.length)) : [])];
  });
}

export function showStats() {
  const pops = allPops();
  const mine = pops.filter((p) => markOf(p.id) === 'have').map((pop) => ({ pop, own: detailsOf(pop.id) }));
  const copies = mine.reduce((n, { own }) => n + own.count, 0), paid = sum(mine, 'paid'), worth = sum(mine, 'worth');
  const special = FINISHES.map(([, label, test]) => [label, mine.filter(({ pop }) => test(pop)).length]).filter(([, n]) => n);
  const years = [...count(mine.filter(({ pop }) => pop.year), ({ pop }) => pop.year)].sort(([a], [b]) => b - a);
  const extra = mine.filter(({ own }) => own.count > 1).map(({ pop, own }) => `<li class="stat"><span>${esc(pop.name)}${pop.number ? ` #${pop.number}` : ''}</span><b>${own.count}</b></li>`);
  const figures = [[mine.length, mine.length === 1 ? 'Pop' : 'Pops'], copies > mine.length && [copies, 'in total'], paid && [money(paid), 'paid'], worth && [money(worth), 'worth']].filter(Boolean);
  $('stats').innerHTML = `<dl class="figures">${figures.map(([n, label]) => `<div><dd>${n}</dd><dt>${label}</dt></div>`).join('')}</dl>
    ${block('Collections', progressRows(pops))}${block('Specials', special.length ? compare(special) : [])}
    ${block('Year', years.length ? compare(years) : [])}${block('More than one', extra)}`;
  const noPrice = mine.filter(({ own }) => !own.paid).length;
  $('stats-note').textContent = paid && noPrice ? `${plural(noPrice, 'Pop')} without a price` : '';
}
