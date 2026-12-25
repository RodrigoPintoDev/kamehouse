// Adding a collection: pick a series, look at what was found, then add it.
import { franchiseOf } from '../../catalog/franchises.mjs';
import { $, closeOnOutsideTap, esc, fold, plural, setMessage, toast } from '../lib/dom.js';
import { customCollections, findCollection, keepCollection, suggestTitles } from './collections.js';
import { ALL, builtIn } from './franchises.js';
import { thumb } from './photo.js';

const TITLES = 7;
const PHOTOS = 12;
const SPARE = 6; // in case a shop took some down
let found;
let asked = 0;

const isAdded = (name) => Boolean(franchiseOf(name)) || [ALL, ...builtIn, ...customCollections().map((c) => c.name)].some((n) => fold(n) === fold(name));

async function drawTitles() {
  const text = $('collection-name').value.trim();
  const titles = await suggestTitles();
  if (text !== $('collection-name').value.trim()) return; // typed on while the titles loaded
  setMessage('add-preview');
  const matching = text ? titles.filter((t) => fold(t).includes(fold(text))) : [];
  matching.sort((a, b) => fold(b).startsWith(fold(text)) - fold(a).startsWith(fold(text)));
  const names = matching.slice(0, TITLES);
  // The titles do not cover everything, so anything else can still be looked up as typed.
  if (text.length > 1 && !names.some((n) => fold(n) === fold(text))) names.push(text);
  $('add-titles').hidden = !names.length;
  $('add-titles').innerHTML = names.map((n) => `<li><button type="button" class="title" data-title="${esc(n)}"${isAdded(n) ? ' disabled' : ''}>${esc(n)}${isAdded(n) ? '<small>Added</small>' : ''}</button></li>`).join('');
}

async function preview(name) {
  const turn = ++asked;
  $('collection-name').value = name;
  $('collection-name').blur();
  $('add-titles').hidden = true;
  setMessage('add-preview', '<p>Looking for Pops</p>');
  try { found = await findCollection(name); } catch { found = null; }
  if (turn !== asked) return;
  if (!found) return setMessage('add-preview', '<p>No answer. Try again in a moment.</p>');
  const { items } = found;
  if (!items.length) return setMessage('add-preview', `<p>No Pops found for ${esc(name)}. Try a shorter or the English name.</p>`);
  const newest = [...items].sort((a, b) => (b.year ?? 0) - (a.year ?? 0)).filter((p) => p.images.length);
  setMessage('add-preview', `<p><b>${esc(name)}</b>, ${plural(items.length, 'Pop')}</p><div class="thumbs">${newest.slice(0, PHOTOS + SPARE).map(thumb).join('')}</div>
    <div class="actions"><button type="button" class="solid" id="add-confirm">Add ${plural(items.length, 'Pop')}</button></div>`);
}

export function initAddCollection(onChange) {
  $('add-preview').addEventListener('error', ({ target }) => target.remove(), true);
  closeOnOutsideTap('add-collection');
  $('add-open').addEventListener('click', () => {
    $('collection-name').value = '';
    asked++;
    setMessage('add-preview');
    $('add-titles').hidden = true;
    $('add-collection').showModal();
    suggestTitles(); // ready by the time something is typed
  });
  $('collection-name').addEventListener('input', () => { asked++; drawTitles(); });
  $('add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('collection-name').value.trim();
    if (name.length > 1 && !isAdded(name)) preview(name);
  });
  $('add-collection').addEventListener('click', ({ target }) => {
    const button = target.closest('[data-title]');
    if (button) preview(button.dataset.title);
    if (target.id !== 'add-confirm') return;
    if (!keepCollection(found)) return toast('There is no space left for it.');
    $('add-collection').close();
    onChange(found.name);
  });
}
