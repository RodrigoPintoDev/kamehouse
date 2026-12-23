// Searches the games of older consoles in data/consoles.json, forgiving small spelling mistakes.
import { readFileSync } from 'node:fs';

const MAX = 12;
const NOT_GAMES = /card-e|: redux$/i;
const ROMAN = new Map(Object.entries({ ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10', xii: '12', xiii: '13' })); // so 7 finds VII
const wordsOf = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g)?.map((w) => ROMAN.get(w) ?? w) ?? [];
let catalogue;

function load() {
  if (catalogue) return catalogue;
  const { repos, games } = JSON.parse(readFileSync(new URL('../data/consoles.json', import.meta.url), 'utf8'));
  catalogue = { repos, games: games.filter(([title]) => !NOT_GAMES.test(title)).map(([title, releases]) => ({ title, releases, words: wordsOf(title) })) };
  return catalogue;
}

/** How many letters have to change to get from one word to the other, up to `limit`. */
function distance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

/** 0 for a match, 1 or 2 for a likely typo, or null. */
function typos(wanted, words) {
  if (words.some((w) => w === wanted || (w.startsWith(wanted) && !/^\d+$/.test(wanted)))) return 0;
  const limit = wanted.length >= 8 ? 2 : wanted.length >= 5 ? 1 : 0;
  const best = limit ? Math.min(...words.map((w) => distance(wanted, w, limit))) : 1;
  return best <= limit ? best : null;
}

export function searchConsoles(text) {
  const { repos, games } = load();
  const wanted = wordsOf(text);
  if (!wanted.length) return [];
  const found = [];
  for (const g of games) {
    let mistakes = 0;
    for (const w of wanted) { const t = typos(w, g.words); if (t == null) { mistakes = null; break; } mistakes += t; }
    if (mistakes != null) found.push({ g, order: mistakes * 10 + (g.words.length - wanted.length) });
  }
  return found.sort((a, b) => a.order - b.order).slice(0, MAX).map(({ g }) => {
    const [console_, file] = g.releases[0];
    return {
      id: `c${g.words.join('-').slice(0, 80)}`, title: g.title, platforms: g.releases.map(([name]) => name), released: '',
      cover: `https://raw.githubusercontent.com/libretro-thumbnails/${repos[console_]}/master/Named_Boxarts/${encodeURIComponent(`${file}.png`)}`,
    };
  });
}
