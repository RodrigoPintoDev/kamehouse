// The Settings page.
import { $, esc, plural } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';
import { OWNER } from '../lists/anilist.js';
import { customCollections, removeCollection } from '../pops/collections.js';
import { collectionsChanged } from '../pops/index.js';
import { loadFile, saveFile } from './backup.js';
import { initInstall } from './install.js';
import { isShared, stopSharing } from '../pops/share.js';
import { drawSync } from './sync.js';

const VERSION = 'v1.1';

export function showSettings() {
  const added = customCollections();
  $('user').value = load(KEYS.user, OWNER);
  $('collections-block').hidden = !added.length;
  $('added-collections').innerHTML = added.map((c) => `<li><span>${esc(c.name)} <small>${plural(c.items.length, 'Pop')}</small></span><button type="button" class="quiet" data-drop="${esc(c.name)}">Remove</button></li>`).join('');
  $('strict').checked = Boolean(load(KEYS.alerts)?.strict);
  $('stop-sharing').hidden = !isShared();
  drawSync();
}

export function initSettings() {
  initInstall();
  // The wiki and Wikipedia let anyone use their texts as long as they are named.
  $('sources').textContent = `Kame House ${VERSION}. Data: Funko Wiki and Wikipedia (CC BY-SA), Funko, shops, Steam, AniList, libretro.`;
  $('strict').addEventListener('change', ({ target }) => save(KEYS.alerts, { strict: target.checked }));
  $('stop-sharing').addEventListener('click', async () => { await stopSharing(); showSettings(); });
  $('save-backup').addEventListener('click', saveFile);
  $('load-backup').addEventListener('click', () => $('backup-file').click());
  $('backup-file').addEventListener('change', async (e) => {
    if (e.target.files[0]) await loadFile(e.target.files[0]);
    e.target.value = '';
  });
  $('added-collections').addEventListener('click', ({ target }) => {
    const name = target.dataset.drop;
    if (!name || !confirm(`Remove ${name}? Your marks are kept in case you add it again.`)) return;
    removeCollection(name);
    collectionsChanged();
    showSettings();
  });
}
