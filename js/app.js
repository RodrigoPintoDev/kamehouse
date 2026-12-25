// Starts every view and switches between the pages.
import { initGames, refreshGames, showGames } from './games/index.js';
import { allGames, reloadGames } from './games/games.js';
import { $ } from './lib/dom.js';
import { keepPlace, returnTo } from './lib/places.js';
import { initRecommend, receiveSuggestions } from './lib/recommend.js';
import { initSearchFields } from './lib/search-fields.js';
import { KEYS } from './lib/storage.js';
import { lastTab, rememberTab } from './lib/tabs.js';
import { checkLists, initList, showList } from './lists/index.js';
import { reloadSuggestions } from './lists/suggestions.js';
import { initSettings, showSettings } from './menu/settings.js';
import { showStats } from './menu/stats.js';
import { initSync, receiveSync } from './menu/sync.js';
import { saleNews } from './notices/news.js';
import { checkDeals, checkNews, drawUnread, initNotices, showNotices } from './notices/index.js';
import { allPops, loadDeals } from './pops/catalog.js';
import { collectionsChanged, initPops, showCollection, showWanted } from './pops/index.js';
import { markOf, reloadMarks } from './pops/marks.js';
import { keepPrices } from './pops/prices.js';
import { initTimer, showTimer } from './timer/index.js';

const VIEWS = {
  pops: { view: 'view-pops', tab: 'pops', show: showCollection },
  wants: { view: 'view-pops', tab: 'pops', show: showWanted },
  anime: { view: 'view-list', tab: 'anime', show: () => showList('anime') },
  games: { view: 'view-games', tab: 'games', show: showGames },
  menu: { view: 'view-menu', tab: 'menu', show() {} },
  notices: { view: 'view-notices', tab: 'notices', show: showNotices },
  timer: { view: 'view-timer', tab: 'menu', show: showTimer },
  stats: { view: 'view-stats', tab: 'menu', show: showStats },
  manga: { view: 'view-list', tab: 'menu', show: () => showList('manga') },
  settings: { view: 'view-settings', tab: 'menu', show: showSettings },
};
let current;

function route(event) {
  // Links can carry suggestions or another device's key. Each one tidies the address after reading it.
  receiveSync();
  receiveSuggestions();
  // Opened without an address, the app continues on the page it was on.
  if (!current && !location.hash) history.replaceState(null, '', `#${lastTab('page', 'pops')}`);
  const wanted = location.hash.slice(1);
  if (wanted === 'main' && current) return; // the skip link
  const name = Object.hasOwn(VIEWS, wanted) ? wanted : 'pops';
  if (name === current) return;
  if (current) keepPlace(current);
  current = name;
  rememberTab('page', name === 'wants' ? 'pops' : name); // Pops remembers Want by itself
  const { view, tab, show } = VIEWS[name];
  document.querySelectorAll('[data-tab]').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  for (const other of Object.values(VIEWS)) $(other.view).hidden = other.view !== view;
  show();
  if (event) { returnTo(name); $('main').focus({ preventScroll: true }); }
}

/** What to draw again when another device changed something. */
const RELOAD = { [KEYS.marks]: reloadMarks, [KEYS.games]: reloadGames, [KEYS.collections]: () => collectionsChanged(), [KEYS.suggestions]: reloadSuggestions, [KEYS.notices]: drawUnread };

const news = () => checkNews(allPops(), allGames(), (id) => markOf(id) === 'want');

initSearchFields();
initRecommend();
initList();
initGames();
initSettings();
initNotices();
initTimer();
initSync((keys) => keys.forEach((key) => RELOAD[key]?.()), ({ prices, sales, finds }) => { keepPrices(prices); checkDeals([...finds, ...saleNews(allGames(), sales)]); });
const ready = initPops(news);
addEventListener('hashchange', route);
// Tapping the page you are on goes back to its top.
document.querySelector('.tabs').addEventListener('click', ({ target }) => {
  if (target.closest('a')?.hash === `#${current}`) scrollTo({ top: 0, behavior: 'smooth' });
});
route();
await ready;
if (['pops', 'wants', 'stats'].includes(current)) VIEWS[current].show();
await Promise.allSettled([refreshGames(), checkLists(), loadDeals().then(checkDeals)]);
news();
