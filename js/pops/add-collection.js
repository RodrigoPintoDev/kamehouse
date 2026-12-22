// The dialog that adds and removes collections.
import { $, closeOnOutsideTap, esc, plural, setMessage, toast } from '../lib/dom.js';
import { addCollection, customCollections, removeCollection, suggestTitles } from './collections.js';
import { builtIn } from './franchises.js';

function drawAdded() {
  setMessage('added-collections', customCollections().map((c) => `<p>${esc(c.name)}, ${plural(c.items.length, 'Pop')} <button type="button" class="quiet" data-drop="${esc(c.name)}">Remove</button></p>`).join(''));
}

export function initAddCollection(onChange) {
  closeOnOutsideTap('add-collection');
  $('add-open').addEventListener('click', async () => {
    drawAdded();
    $('add-collection').showModal();
    $('title-list').innerHTML = (await suggestTitles()).map((t) => `<option value="${esc(t)}">`).join('');
  });
  $('add-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('collection-name').value.trim();
    if (builtIn.some((n) => n.toLowerCase() === name.toLowerCase())) return toast(`${name} is already on your shelf.`);
    $('add-submit').disabled = true;
    $('add-submit').textContent = 'Looking for Pops';
    try {
      const count = await addCollection(name);
      if (!count) return toast(`No Funko Pops found for ${name}. Check the spelling, or pick one from the list.`);
      $('collection-name').value = '';
      $('add-collection').close();
      onChange(name);
      toast(`Added ${name} with ${plural(count, 'Pop')}.`);
    } catch { toast('That did not work. Check your connection and try again.'); }
    finally { $('add-submit').disabled = false; $('add-submit').textContent = 'Add'; }
  });
  $('added-collections').addEventListener('click', ({ target }) => {
    const name = target.dataset.drop;
    if (!name || !confirm(`Remove ${name}? Your marks are kept in case you add it again.`)) return;
    removeCollection(name);
    drawAdded();
    onChange();
  });
}
