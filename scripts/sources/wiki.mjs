// The Funko Wiki "Pop! Animation" tables: every box number with each of its versions.
// Text only, because the wiki's image server does not let other sites use its photos.
import { createRecord } from '../catalog/record.mjs';
import { fixSpelling, squash, stripTags } from '../catalog/text.mjs';
import { CHASE, exclusiveOf, finishOf, seriesOf } from '../catalog/traits.mjs';
import { getJson } from './http.mjs';

const API = 'https://funko.fandom.com/api.php?format=json&action=parse&page=Pop!_Animation&prop=wikitext';
const PACKS_HEADING = /==\s*Pop! Animation Multi-packs List\s*==/;

const splitRows = (table) => table.split(/^\|-.*$/m);
const cleanMarkup = (text) => squash(fixSpelling(stripTags(text.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, ''))));

/** "Metallic - 2015 SDCC" is Metallic, "Planet Arlia - Toy Tokyo" is Planet Arlia, "Original" is null. */
function versionOf(note) {
  const text = cleanMarkup(note).replace(/\b(gitd|glow[- ]in[- ]the[- ]dark)\b/gi, 'Glow');
  if (/\bchase\b/i.test(text)) return CHASE;
  const first = text.split(/\s+-\s+|\s*\/\s*/)[0].trim();
  if (/chrome/i.test(first)) return first.replace(/chrome/i, 'chrome');
  const finish = finishOf(text);
  if (finish) return finish;
  return !first || /^(ori\w+|regular|standard)$/i.test(first) || exclusiveOf(first) ? null : first;
}

/** Rows that share a box number only state it once, and the odd one has a typo. */
function numberRows(rows) {
  let number = null;
  const numbered = rows.map((row) => {
    const found = row.match(/^!.*?#\s?(\d+)\s*$/m);
    if (found) number = Number(found[1]);
    return { row, number };
  });
  numbered.forEach((r, i) => {
    const before = numbered[i - 1]?.number, after = numbered[i + 1]?.number;
    // The table is in box order, so a number that jumps out of a run of three is a typo.
    if (before && after === before + 2 && r.number !== before && r.number !== after) r.number = before + 1;
  });
  return numbered;
}

function parseCells(row) {
  const text = row.replace(/\[\[File:[^\]]*\]\]/g, '');
  const name = text.split(/^!/m).slice(1)
    .map((h) => cleanMarkup(h.split(/^\|/m)[0].replace(/^[^|\n]*span="?\d+"?\s*\|/, '')))
    .find((h) => h && !/^#?\s?\d+$/.test(h));
  const cells = text.split(/^\|/m).slice(1).map((c) => c.trim());
  const notes = (cells.at(-2) ?? '').split('\n');
  return {
    name,
    series: seriesOf(cells.at(-1)) ?? 'Dragon Ball',
    years: text.match(/\b20[12]\d\b/g) ?? [],
    note: notes.filter((l) => !l.startsWith('#')).join(' '),
    versions: notes.filter((l) => l.startsWith('#')).map((l) => l.slice(1).trim()),
  };
}

function parseRow({ row, number }) {
  if (!/''[^'\n]*Dragon\s*Ball/i.test(row)) return [];
  const { name, series, years, note, versions } = parseCells(row);
  if (!name) return [];
  const shared = {
    from: 'wiki', number, series, line: number ? 'Pop' : 'Multi-pack',
    name: name.replace(/\s*\((metallic|flocked)\)$/i, ''), onlyVersion: versions.length < 2,
  };
  if (!versions.length) {
    return [createRecord({ ...shared, finish: versionOf(note) ?? finishOf(name), exclusive: exclusiveOf(note), year: Number(years[0]) || null })];
  }
  return versions.map((v, i) => createRecord({
    ...shared, finish: versionOf(v), exclusive: exclusiveOf(v) ?? exclusiveOf(note), year: Number(years[Math.min(i, years.length - 1)]) || null,
  }));
}

export function parseWiki(wikitext) {
  const [singles, packs = ''] = wikitext.split(PACKS_HEADING);
  return [...numberRows(splitRows(singles)), ...splitRows(packs).map((row) => ({ row, number: null }))].flatMap(parseRow);
}

export const wiki = { name: 'Funko Wiki', read: async () => parseWiki((await getJson(API)).parse.wikitext['*']) };
