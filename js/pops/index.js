// The Pops view: puts the pieces together and reacts to clicks.
import { $, plural, setMessage, toast } from '../lib/dom.js';
import { lastTab, rememberTab } from '../lib/tabs.js';
import { initAddCollection } from './add-collection.js';
import { card, initSwipes, refreshMarks } from './card.js';
import { allPops, currentPops, getPop, isLoaded, lastAdded, loadCatalog, prepareCatalog } from './catalog.js';
import { refreshCollections } from './collections.js';
import { initDetail, openDetail } from './detail.js';
import { applyFilters, clearFilters, drawFilters, initFilters } from './filters.js';
import { ALL, currentFranchise, drawDots, drawFranchises, initFranchises } from './franchises.js';
import { onMarksChange, toggleMark } from './marks.js';
import { drawShare, initShare } from './share.js';
import { replaceBrokenPhotos } from './photo.js';
import { drawProgress } from './progress.js';

const NOTHING_MARKED = {
  have: 'Nothing here yet.',
  want: 'Nothing here yet.',
  none: 'Every Pop is marked.',
};
const NO_MATCHES = '<p>No Pops match these filters.</p><button type="button" class="solid" id="clear">Clear filters</button>';

function drawGrid() {
  const { shown, status, narrowed } = applyFilters(currentPops());
  rememberTab('status', status);
  $('grid').innerHTML = shown.map(card).join('');
  drawShare(status === 'want' && shown.length > 0);
  $('count').textContent = plural(shown.length, 'Pop');
  setMessage('empty', shown.length ? '' : narrowed ? NO_MATCHES : `<p>${NOTHING_MARKED[status]}</p>`);
}

function onClick({ target }) {
  const button = target.closest('[data-set]');
  if (button) {
    const saved = toggleMark(button.closest('[data-id]').dataset.id, button.dataset.set);
    if (!saved) toast('This browser is blocking storage, so marks will not be kept.');
    return;
  }
  const photo = target.closest('.photo');
  if (photo) openDetail(getPop(photo.closest('[data-id]').dataset.id));
}

let loaded = () => {};
/** After a collection was added, removed or updated. */
export function collectionsChanged(wanted) {
  prepareCatalog();
  drawFranchises(wanted);
  showPops();
  loaded(allPops());
}

/** `onLoaded` gets every Pop, now and whenever the lists change. */
export async function initPops(onLoaded) {
  loaded = onLoaded;
  initFranchises(showPops);
  initAddCollection(collectionsChanged);
  initDetail();
  initShare();
  onMarksChange(() => { refreshMarks(); drawProgress(); });
  initFilters(drawGrid);
  const status = document.querySelector(`[name=status][value="${lastTab('status', 'all')}"]`);
  if (status) status.checked = true;
  replaceBrokenPhotos();
  initSwipes($('grid'), getPop);
  document.addEventListener('click', onClick);
  $('empty').addEventListener('click', (e) => { if (e.target.id === 'clear') { clearFilters(); drawGrid(); } });
  try {
    await loadCatalog();
    loaded(allPops());
    refreshCollections().then((changed) => { if (changed) collectionsChanged(); });
  } catch {
    setMessage('empty', '<p>The Pop list did not load. Check your connection, then reload the page.</p>');
  }
}

let before = null; // what was on screen before the want list
const chosenStatus = () => document.querySelector('[name=status]:checked').value;
const chooseStatus = (value) => { document.querySelector(`[name=status][value=${value}]`).checked = true; };

/** Everything wanted, from every collection. */
export function showWanted() {
  before ??= { franchise: currentFranchise(), status: chosenStatus() };
  drawFranchises(ALL);
  clearFilters();
  chooseStatus('want');
  showPops();
}

/** The Pops page, back as it was before the want list, unless something else was picked there. */
export function showCollection() {
  if (before && currentFranchise() === ALL && chosenStatus() === 'want') {
    drawFranchises(before.franchise);
    chooseStatus(before.status);
  }
  before = null;
  showPops();
}

export function showPops() {
  if (!isLoaded()) return;
  drawDots(lastAdded());
  drawFilters(currentPops());
  drawProgress();
  drawGrid();
}
