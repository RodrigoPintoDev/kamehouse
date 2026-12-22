// Starts every view and switches between the tabs.
import { initGames, showGames } from './games/index.js';
import { $ } from './lib/dom.js';
import { initRecommend, receiveSuggestions } from './lib/recommend.js';
import { initList, showList } from './lists/index.js';
import { initMore, showMore } from './more/index.js';
import { receiveShelf } from './more/transfer.js';
import { initPops, showPops } from './pops/index.js';
import { initTimer, showTimer } from './timer/index.js';

const VIEWS = {
  pops: { view: 'view-pops', tab: 'pops', show: showPops },
  anime: { view: 'view-list', tab: 'anime', show: () => showList('anime') },
  manga: { view: 'view-list', tab: 'anime', show: () => showList('manga') },
  games: { view: 'view-games', tab: 'games', show: showGames },
  timer: { view: 'view-timer', tab: 'more', show: showTimer },
  more: { view: 'view-more', tab: 'more', show: showMore },
};
let current;

/** Links can carry a shelf or suggestions. Each one tidies the address after reading it. */
function receive() {
  receiveShelf();
  receiveSuggestions();
}

function route(event) {
  receive();
  const wanted = location.hash.slice(1);
  if (wanted === 'main' && current) return; // the skip link
  const name = Object.hasOwn(VIEWS, wanted) ? wanted : 'pops';
  if (name === current) return;
  current = name;
  const { view, tab, show } = VIEWS[name];
  document.querySelectorAll('[data-tab]').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  for (const other of Object.values(VIEWS)) $(other.view).hidden = other.view !== view;
  show();
  if (event) { scrollTo(0, 0); $('main').focus({ preventScroll: true }); }
}

initRecommend();
initList();
initGames();
initMore();
initTimer();
const ready = initPops();
addEventListener('hashchange', route);
route();
await ready;
if (current === 'pops') showPops();
