// The Pops view: puts the pieces together and reacts to clicks.
import { $, plural, setMessage, toast } from '../lib/dom.js';
import { card, refreshMarks } from './card.js';
import { currentPops, getPop, isLoaded, loadCatalog } from './catalog.js';
import { initDetail, openDetail } from './detail.js';
import { applyFilters, clearFilters, onFilterChange } from './filters.js';
import { initFranchises } from './franchises.js';
import { onMarksChange, toggleMark } from './marks.js';
import { replaceBrokenPhotos } from './photo.js';
import { drawProgress } from './progress.js';
import { receiveShelf, sendShelf } from './transfer.js';

const NOTHING_MARKED = {
  have: 'Nothing on your shelf yet. Tap Have on a Pop you own.',
  want: 'Your want list is empty. Tap Want on a Pop you are after.',
  none: 'Every Pop is marked.',
};
const NO_MATCHES = '<p>No Pops match these filters.</p><button type="button" class="solid" id="clear">Clear filters</button>';

function drawGrid() {
  const { shown, status, narrowed } = applyFilters(currentPops());
  $('grid').innerHTML = shown.map(card).join('');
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

const longDate = (day) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export async function initPops() {
  initFranchises(showPops);
  initDetail();
  receiveShelf();
  onMarksChange(() => { refreshMarks(); drawProgress(); });
  onFilterChange(drawGrid);
  replaceBrokenPhotos();
  document.addEventListener('click', onClick);
  $('empty').addEventListener('click', (e) => { if (e.target.id === 'clear') { clearFilters(); drawGrid(); } });
  $('transfer').addEventListener('click', sendShelf);
  try {
    $('checked').textContent = `New Pops are added automatically. List last updated ${longDate(await loadCatalog())}.`;
  } catch {
    setMessage('empty', '<p>The Pop list did not load. Check your connection, then reload the page.</p>');
  }
}

export function showPops() {
  if (!isLoaded()) return;
  drawProgress();
  drawGrid();
}
