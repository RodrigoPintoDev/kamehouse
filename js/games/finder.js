// The search field that finds games to add.
import { $, esc, setMessage } from '../lib/dom.js';
import { resultRow } from './card.js';
import { getGame } from './games.js';
import { searchGames } from './sources.js';

const TYPING_MS = 600; // the game databases ask not to be called on every key
const MIN = 2;
const cache = new Map();
let results = [];
let timer, request;

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const byHand = (title) => `<button type="button" class="quiet" data-by-hand="${esc(title)}">Add "${esc(title)}" without looking it up</button>`;

export function closeFinder() {
  clearTimeout(timer);
  request?.abort();
  $('game-q').value = '';
  showResults(false);
  setMessage('results-note');
}

function showResults(shown) {
  $('results').hidden = $('results-title').hidden = !shown;
}

/** Games on the list already show above. */
function drawResults(games) {
  results = games.filter((g) => !getGame(g.id));
  showResults(results.length > 0);
  $('results').innerHTML = results.map((g) => resultRow(g)).join('');
}

async function find(text) {
  request?.abort();
  const { signal } = request = new AbortController();
  let done = false;
  const early = (games) => { if (!done && !signal.aborted && games.length) drawResults(games); };
  if (!cache.has(text)) { showResults(false); setMessage('results-note', '<p>Searching.</p>'); }
  try {
    if (!cache.has(text)) cache.set(text, await searchGames(text, signal, early));
    if (signal.aborted) return;
    drawResults(cache.get(text));
    setMessage('results-note', `${cache.get(text).length ? '' : `<p>No game found for ${esc(text)}.</p>`}${byHand(text)}`);
  } catch {
    if (signal.aborted) return;
    showResults(false);
    setMessage('results-note', `<p>The search did not answer. Wait a minute and try again.</p>${byHand(text)}`);
  } finally { done = true; }
}

/** Calls `onPick` with the chosen game. */
export function initFinder(onPick) {
  $('game-q').addEventListener('input', () => {
    clearTimeout(timer);
    const text = $('game-q').value.trim();
    if (text.length < MIN) { request?.abort(); showResults(false); return setMessage('results-note'); }
    timer = setTimeout(find, TYPING_MS, text);
  });
  $('finder').addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(timer);
    const text = $('game-q').value.trim();
    if (text.length >= MIN) find(text);
    $('game-q').blur(); // puts the phone keyboard away
  });
  $('view-games').addEventListener('click', ({ target }) => {
    const id = target.closest('[data-result]')?.dataset.result;
    const title = target.dataset.byHand;
    if (id) onPick(results.find((g) => g.id === id));
    if (title) onPick({ id: `m${slug(title) || Date.now()}`, title });
  });
}
