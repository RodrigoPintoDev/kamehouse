// The Games view.
import { $, plural, segments, setMessage } from '../lib/dom.js';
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
let status = 'playing';

function draw() {
  const games = allGames();
  const tabs = Object.entries(STATUSES).map(([s, name]) => [s, games.filter((g) => g.status === s).length, name]).filter(([, count]) => count);
  if (!tabs.some(([s]) => s === status)) status = tabs[0]?.[0] ?? 'playing';
  const hours = games.reduce((sum, g) => sum + (g.hours ?? 0), 0);
  $('games-total').textContent = games.length ? `${plural(games.length, 'game')}${hours ? `, ${plural(Math.round(hours * 10) / 10, 'hour')} played` : ''}` : '';
  $('games-tools').hidden = !games.length;
  $('games-status').innerHTML = segments('games', tabs.map(([s, count, name]) => [s, `${name} ${count}`]), status);
  $('games-list').innerHTML = games.filter((g) => g.status === status).sort(SORTS[$('games-sort').value]).map(gameCard).join('');
  setMessage('games-empty', games.length ? '' : '<p>Search for a game above to start your list. Add what you are playing, finished, want to buy or want to check out.</p>');
}

let looking = false;
/** Fills in games that came without details, and checks release dates once a day. */
async function refreshDetails() {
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
  refreshDetails();
}

function showStatus(wanted) {
  status = wanted;
  closeFinder();
  showGames();
}

export function initGames() {
  offerGames(() => showStatus('check'));
  initFinder(openGame);
  initSheet(showStatus);
  replaceBrokenCovers();
  onGamesChange(draw);
  $('games-status').addEventListener('change', (e) => { status = e.target.value; draw(); document.querySelector('[name=games]:checked')?.focus(); });
  $('games-sort').addEventListener('change', draw);
  $('games-recommend').addEventListener('click', () => openRecommend('games'));
  $('games-list').addEventListener('click', ({ target }) => {
    const id = target.closest('[data-game]')?.dataset.game;
    if (id) openGame(getGame(id));
  });
}
