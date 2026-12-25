// The Games view.
import { $, fold, segments, showChosen } from '../lib/dom.js';
import { lastTab, rememberTab } from '../lib/tabs.js';
import { openRecommend } from '../lib/recommend.js';
import { gameCard, replaceBrokenCovers } from './card.js';
import { closeFinder, initFinder } from './finder.js';
import { allGames, getGame, onGamesChange, STATUSES, updateDetails } from './games.js';
import { offerGames } from './recommend.js';
import { openGame, initSheet } from './sheet.js';
import { detailsOf, needsDetails } from './sources.js';

const SORTS = {
  recent: (a, b) => b.changed - a.changed,
  hours: (a, b) => (b.hours ?? 0) - (a.hours ?? 0),
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  released: (a, b) => (b.released ?? '').localeCompare(a.released ?? ''),
  name: (a, b) => a.title.localeCompare(b.title),
};
const ALL = 'all';
let status = lastTab('games', ALL);

function draw() {
  const games = allGames();
  const inTab = (s) => (s === ALL ? games : games.filter((g) => g.status === s));
  const tabs = [[ALL, 'All'], ...Object.entries(STATUSES)].filter(([s]) => inTab(s).length);
  if (!tabs.some(([s]) => s === status)) status = ALL;
  rememberTab('games', status);
  const words = fold($('game-q').value.trim()).split(/\s+/).filter(Boolean);
  $('games-sort').hidden = games.length < 2;
  $('games-status').hidden = !games.length || words.length > 0;
  $('games-status').innerHTML = segments('games', tabs, status);
  showChosen('games-status');
  const everywhere = words.length > 0 || status === ALL;
  const shown = words.length ? games.filter((g) => words.every((w) => fold(g.title).includes(w))) : inTab(status);
  $('games-list').innerHTML = [...shown].sort(SORTS[$('games-sort').value]).map((g) => gameCard(g, everywhere ? STATUSES[g.status] : '')).join('');
}

let looking = false;
/** Fills in games that came without details, and checks release dates once a day. */
export async function refreshGames() {
  const due = allGames().filter(needsDetails);
  if (!due.length || looking) return;
  looking = true;
  try {
    const details = await detailsOf(due);
    if (Object.keys(details).length) updateDetails(details);
  } finally { looking = false; }
}

export function showGames() {
  draw();
  refreshGames().catch(() => {});
}

function afterAdding() {
  status = ALL;
  closeFinder();
  showGames();
}

export function initGames() {
  offerGames(afterAdding);
  $('game-q').addEventListener('input', draw);
  initFinder(openGame);
  initSheet(afterAdding);
  replaceBrokenCovers();
  onGamesChange(draw);
  $('games-status').addEventListener('change', (e) => { status = e.target.value; draw(); document.querySelector('[name=games]:checked')?.focus(); });
  if (Object.hasOwn(SORTS, lastTab('games-sort', ''))) $('games-sort').value = lastTab('games-sort');
  $('games-sort').addEventListener('change', ({ target }) => { rememberTab('games-sort', target.value); draw(); });
  $('games-recommend').addEventListener('click', () => openRecommend('games'));
  $('games-list').addEventListener('click', ({ target }) => {
    const id = target.closest('[data-game]')?.dataset.game;
    if (id) openGame(getGame(id));
  });
}
