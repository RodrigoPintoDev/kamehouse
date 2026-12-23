// The page friends see: somebody's want list, without buttons.
import { $, plural, setMessage } from './lib/dom.js';
import { card, initSwipes } from './pops/card.js';
import { getPop, loadCatalog } from './pops/catalog.js';
import { replaceBrokenPhotos } from './pops/photo.js';
import { currentId } from './pops/renamed.js';

const code = location.hash.slice(1);
const byRelease = (a, b) => b.released - a.released || (b.number ?? 0) - (a.number ?? 0);

try {
  const res = await fetch(`/api/wants?code=${encodeURIComponent(code)}`);
  if (res.status === 404) setMessage('empty', '<p>This list is no longer shared.</p>');
  else if (!res.ok) throw new Error(res.status);
  else {
    const { want, items } = await res.json();
    await loadCatalog(items);
    const pops = want.map((id) => getPop(currentId(id))).filter(Boolean).sort(byRelease);
    replaceBrokenPhotos();
    initSwipes($('grid'), getPop);
    $('grid').innerHTML = pops.map((p) => card(p, { marks: false })).join('');
    $('total').textContent = plural(pops.length, 'Pop');
    if (!pops.length) setMessage('empty', '<p>Nothing on the list right now.</p>');
  }
} catch { setMessage('empty', '<p>The list did not load. Check your connection, then reload the page.</p>'); }
