import { initPops, showPops } from './pops.js';
import { initList, showList } from './anilist.js';

const main = document.getElementById('main');
let current;

function route(event) {
  const tab = ['pops', 'anime', 'manga'].find((t) => location.hash === `#${t}`) ?? (location.hash === '#main' ? current : null) ?? 'pops';
  if (tab === current) return;
  current = tab;
  document.querySelectorAll('[data-tab]').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.getElementById('view-pops').hidden = tab !== 'pops';
  document.getElementById('view-list').hidden = tab === 'pops';
  if (tab === 'pops') showPops(); else showList(tab);
  if (event) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
}

initList();
const ready = initPops();
addEventListener('hashchange', route);
route();
await ready;
if (current === 'pops') showPops();
