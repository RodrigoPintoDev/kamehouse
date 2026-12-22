// Starts both views and switches between the tabs.
import { $ } from './lib/dom.js';
import { initList, showList } from './lists/index.js';
import { initPops, showPops } from './pops/index.js';

const TABS = {
  pops: { view: 'view-pops', show: showPops },
  anime: { view: 'view-list', show: () => showList('anime') },
  manga: { view: 'view-list', show: () => showList('manga') },
};
let current;

function route(event) {
  const wanted = location.hash.slice(1);
  if (wanted === 'main' && current) return; // the skip link
  const tab = Object.hasOwn(TABS, wanted) ? wanted : 'pops';
  if (tab === current) return;
  current = tab;
  document.querySelectorAll('[data-tab]').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  for (const { view } of Object.values(TABS)) $(view).hidden = view !== TABS[tab].view;
  TABS[tab].show();
  if (event) { scrollTo(0, 0); $('main').focus({ preventScroll: true }); }
}

initList();
const ready = initPops();
addEventListener('hashchange', route);
route();
await ready;
if (current === 'pops') showPops();
