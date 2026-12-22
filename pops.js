import { $, esc, load, save, toast } from './util.js';

const SERIES = { 'Dragon Ball': 'Dragon Ball', Z: 'Dragon Ball Z', GT: 'Dragon Ball GT', Super: 'Dragon Ball Super', Daima: 'Dragon Ball Daima' };
const NEW_FOR_DAYS = 45;
let pops = [];
let byId = new Map();
let marks = load('shelf:marks', {});

// Star positions for the seven balls, in a 100 x 100 box.
const STARS = [[[50, 50]], [[37, 42], [63, 58]], [[50, 34], [34, 62], [66, 62]], [[37, 37], [63, 37], [37, 63], [63, 63]],
  [[50, 29], [29, 45], [71, 45], [37, 69], [63, 69]], [[36, 30], [64, 30], [25, 52], [75, 52], [37, 73], [63, 73]], [[50, 50], [50, 25], [28, 37], [72, 37], [28, 63], [72, 63], [50, 75]]];
const starPath = ([x, y], r = 9) => `M${Array.from({ length: 10 }, (_, i) => {
  const a = (Math.PI / 5) * i - Math.PI / 2, d = i % 2 ? r * 0.42 : r;
  return `${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}`;
}).join('L')}Z`;

function drawBalls() {
  $('balls').innerHTML = STARS.map((stars, i) => `<li><svg viewBox="0 0 100 100">
    <clipPath id="b${i}"><circle cx="50" cy="50" r="47"/></clipPath>
    <circle class="shell" cx="50" cy="50" r="48"/>
    <g clip-path="url(#b${i})"><rect class="fill level" width="100" height="100" style="transform:scaleY(0)"/></g>
    <path class="stars" d="${stars.map((s) => starPath(s)).join('')}"/>
    <ellipse class="shine" cx="31" cy="22" rx="11" ry="6" transform="rotate(-38 31 22)"/></svg></li>`).join('');
}

function drawTally() {
  const count = (m) => pops.filter((p) => marks[p.id] === m).length;
  const have = count('have'), want = count('want');
  const share = pops.length ? (have / pops.length) * 7 : 0;
  [...$('balls').children].forEach((li, i) => {
    const level = Math.max(0, Math.min(1, share - i));
    li.classList.toggle('full', level === 1);
    li.querySelector('.level').style.transform = `scaleY(${level})`;
  });
  $('tally').innerHTML = `<strong>${have} of ${pops.length}</strong>${have || want ? `on your shelf, ${want} on the want list` : 'Mark the Pops you have to start filling the Dragon Balls.'}`;
}

const sized = (src, width) => {
  const url = new URL(src, location.href);
  if (url.host === 'cdn.shopify.com') url.searchParams.set('width', width);
  return url.href;
};
// A version without its own photo borrows one from another version with the same box number.
const photos = (p) => {
  if (p.images.length || !p.number) return p.images;
  return pops.find((o) => o.number === p.number && o.images.length)?.images ?? [];
};
const isNew = (p) => p.added && Date.now() - Date.parse(p.added) < NEW_FOR_DAYS * 864e5;
const flag = (p) => (p.preorder ? 'Pre-order' : isNew(p) ? 'New' : '');
const version = (p) => [p.line !== 'Pop' && p.line, p.finish].filter(Boolean).join(', ');
const about = (p) => [SERIES[p.series], p.year].filter(Boolean).join(', ');
const label = (p) => [p.name, p.finish].filter(Boolean).join(', ');

const placeholder = (p) => `<span class="none"><b>${p.number ?? 'Pop'}</b>No photo yet</span>`;
const img = (p, width, lazy) => {
  const list = photos(p);
  return list.length
    ? `<img src="${esc(sized(list[0], width))}" data-pop="${esc(p.id)}" data-try="0" data-width="${width}" alt="" referrerpolicy="no-referrer" decoding="async"${lazy ? ' loading="lazy"' : ''}>`
    : placeholder(p);
};
const buttons = (p) => ['have', 'want'].map((m) => `<button type="button" data-set="${m}" aria-pressed="${marks[p.id] === m}" aria-label="${m === 'have' ? 'Have' : 'Want'} ${esc(label(p))}">${m === 'have' ? 'Have' : 'Want'}</button>`).join('');

const card = (p) => `<li class="pop" data-id="${esc(p.id)}" data-mark="${marks[p.id] ?? ''}">
  <button type="button" class="photo" aria-label="Details for ${esc(label(p))}">${img(p, 400, true)}${p.number ? `<span class="no">${p.number}</span>` : ''}${flag(p) ? `<span class="flag">${flag(p)}</span>` : ''}</button>
  <div class="info"><h2>${esc(p.name)}</h2>${version(p) ? `<p class="version">${esc(version(p))}</p>` : ''}<p>${esc(about(p))}</p>${p.exclusive ? `<p>${esc(p.exclusive)}${p.exclusive === 'Exclusive' ? '' : ' exclusive'}</p>` : ''}</div>
  <div class="marks">${buttons(p)}</div></li>`;

const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const haystack = (p) => fold(`${p.name} #${p.number ?? ''} ${p.finish ?? ''} ${p.exclusive ?? ''} ${SERIES[p.series] ?? ''} ${p.line} ${p.year ?? ''}`)
  .replace(/super saiyan/g, 'super saiyan ssj ss');
const KIND = {
  regular: (p) => p.line === 'Pop' && !p.finish,
  chase: (p) => p.finish === 'Chase',
  finish: (p) => p.line === 'Pop' && p.finish && p.finish !== 'Chase',
  preorder: (p) => p.preorder,
  packs: (p) => p.line === 'Multi-pack',
  small: (p) => ['Keychain', 'Bitty Pop', 'Pocket Pop'].includes(p.line),
};
const SORT = {
  new: (a, b) => (b.number ?? 0) - (a.number ?? 0) || a.name.localeCompare(b.name),
  number: (a, b) => (a.number ?? 1e6) - (b.number ?? 1e6) || a.name.localeCompare(b.name),
  name: (a, b) => a.name.localeCompare(b.name) || (a.number ?? 1e6) - (b.number ?? 1e6),
};

function draw() {
  const words = fold($('q').value).split(/\s+/).filter(Boolean);
  const status = document.querySelector('[name=status]:checked').value;
  const series = $('series').value, kind = $('kind').value;
  const shown = pops.filter((p) => (status === 'all' || (marks[p.id] ?? 'none') === status)
    && (!series || p.series === series) && (!kind || KIND[kind](p)) && words.every((w) => p.text.includes(w)))
    .sort(SORT[$('sort').value]);
  $('grid').innerHTML = shown.map(card).join('');
  $('count').textContent = shown.length === 1 ? '1 Pop' : `${shown.length} Pops`;
  const filtered = words.length || series || kind;
  $('empty').hidden = shown.length > 0;
  $('empty').innerHTML = shown.length ? '' : filtered
    ? '<p>No Pops match these filters.</p><button type="button" class="solid" id="clear">Clear filters</button>'
    : `<p>${status === 'have' ? 'Nothing on your shelf yet. Tap Have on a Pop you own.' : status === 'want' ? 'Your want list is empty. Tap Want on a Pop you are after.' : 'Every Pop is marked.'}</p>`;
}

function mark(id, value) {
  // Another tab may have saved since this one loaded.
  marks = load('shelf:marks', {});
  if (marks[id] === value) delete marks[id]; else marks[id] = value;
  if (!save('shelf:marks', marks)) toast('This browser is blocking storage, so marks will not be kept.');
  refreshMarks();
}
function refreshMarks() {
  document.querySelectorAll('.pop, #detail-body').forEach((el) => {
    const now = marks[el.dataset.id] ?? '';
    el.dataset.mark = now;
    el.querySelectorAll('[data-set]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.set === now));
  });
  drawTally();
}

function openDetail(p) {
  const body = $('detail-body');
  body.dataset.id = p.id;
  const shop = p.url && new URL(p.url).host.replace(/^www\./, '');
  body.innerHTML = `<div class="big">${img(p, 900, false)}</div>
    <div class="text"><h2 id="detail-name">${esc(p.name)}</h2>
    <p>${esc([p.number && `Box number ${p.number}`, version(p), about(p)].filter(Boolean).join(', '))}</p>
    ${p.exclusive ? `<p>${esc(p.exclusive)}${p.exclusive === 'Exclusive' ? '' : ' exclusive'}</p>` : ''}
    ${!p.images.length && photos(p).length ? '<p>The photo shows another version of this Pop.</p>' : ''}
    ${shop ? `<p><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">See it at ${esc(shop)}</a></p>` : '<p><a href="https://funko.fandom.com/wiki/Pop!_Animation" target="_blank" rel="noopener noreferrer">Find it on the Funko Wiki</a></p>'}</div>
    <div class="marks">${buttons(p)}</div>`;
  $('detail').showModal();
}

// Marks live in this browser, so moving them means carrying them in a link.
const pack = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = (s) => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')));

async function transfer() {
  const list = (m) => Object.keys(marks).filter((id) => marks[id] === m);
  if (!Object.keys(marks).length) return toast('Mark a Pop first, then copy your shelf across.');
  const url = `${location.origin}${location.pathname}#shelf=${pack({ h: list('have'), w: list('want'), a: load('shelf:anilist', null) })}`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'My shelf', url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Open it on your other device.'); }
  catch { prompt('Open this link on your other device', url); }
}

function receive() {
  if (!location.hash.startsWith('#shelf=')) return;
  try {
    const { h, w, a } = unpack(location.hash.slice(7));
    const clean = (l) => (Array.isArray(l) ? l.filter((id) => typeof id === 'string' && /^[a-z0-9-]{1,90}$/.test(id)) : []);
    const have = clean(h), want = clean(w);
    if (confirm(`Add ${have.length} Have and ${want.length} Want marks to this device?`)) {
      for (const id of want) marks[id] = 'want';
      for (const id of have) marks[id] = 'have';
      save('shelf:marks', marks);
      if (typeof a === 'string' && !load('shelf:anilist', null)) save('shelf:anilist', a.slice(0, 40));
      toast('Your shelf is on this device now.');
    }
  } catch { toast('That link is incomplete. Copy it again from your other device.'); }
  history.replaceState(null, '', location.pathname + '#pops');
}

export async function initPops() {
  drawBalls();
  receive();
  let typing;
  $('q').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(draw, 120); });
  $('filters').addEventListener('change', (e) => { if (e.target.id !== 'q') draw(); });
  $('empty').addEventListener('click', (e) => { if (e.target.id === 'clear') { $('q').value = $('series').value = $('kind').value = ''; draw(); $('q').focus(); } });
  document.addEventListener('click', (e) => {
    const set = e.target.closest('[data-set]');
    if (set) return mark(set.closest('[data-id]').dataset.id, set.dataset.set);
    const photo = e.target.closest('.photo');
    if (photo) openDetail(byId.get(photo.parentElement.dataset.id));
  });
  $('detail').addEventListener('click', (e) => { if (e.target === $('detail')) $('detail').close(); });
  $('transfer').addEventListener('click', transfer);
  addEventListener('storage', (e) => { if (e.key === 'shelf:marks') { marks = load('shelf:marks', {}); refreshMarks(); } });
  // Shops take photos down. Work through the backups before giving up.
  document.addEventListener('error', (e) => {
    const el = e.target;
    if (!el.dataset?.pop) return;
    const next = Number(el.dataset.try) + 1, src = photos(byId.get(el.dataset.pop))[next];
    if (src) { el.dataset.try = next; el.src = sized(src, el.dataset.width); }
    else el.outerHTML = placeholder(byId.get(el.dataset.pop));
  }, true);

  try {
    const res = await fetch('data/pops.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    pops = data.items.map((p) => ({ ...p, text: haystack(p) }));
    byId = new Map(pops.map((p) => [p.id, p]));
    $('checked').textContent = `New Pops are added automatically. List last updated ${new Date(`${data.checked}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`;
  } catch {
    $('empty').hidden = false;
    $('empty').innerHTML = '<p>The Pop list did not load. Check your connection, then reload the page.</p>';
  }
}

export function showPops() {
  if (!pops.length) return;
  drawTally();
  draw();
}
