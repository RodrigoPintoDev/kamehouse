// The More tab: the app, backups and the lesser used parts.
import { $, plural } from '../lib/dom.js';
import { allGames, onGamesChange } from '../games/games.js';
import { idsMarked, onMarksChange } from '../pops/marks.js';
import { loadFile, saveFile } from './backup.js';
import { initInstall } from './install.js';
import { sendShelf } from './transfer.js';

export async function showMore() {
  const count = idsMarked('have').length + idsMarked('want').length;
  const kept = await navigator.storage?.persisted?.().catch(() => false);
  $('backup-note').textContent = `${plural(count, 'mark')} and ${plural(allGames().length, 'game')} on this device. ${kept ? 'The browser has agreed not to clear them.' : 'Save a backup now and then, in case this phone is lost or cleared.'}`;
}

export function initMore() {
  initInstall();
  onMarksChange(showMore);
  onGamesChange(showMore);
  $('save-backup').addEventListener('click', saveFile);
  $('load-backup').addEventListener('click', () => $('backup-file').click());
  $('backup-file').addEventListener('change', async (e) => {
    if (e.target.files[0]) await loadFile(e.target.files[0]);
    e.target.value = '';
  });
  $('transfer').addEventListener('click', sendShelf);
}
