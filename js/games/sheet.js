// The panel for one game: what it is, and what you want to remember about it.
import { $, closeOnOutsideTap, esc, externalLink, joined, segments, toast } from '../lib/dom.js';
import { picture, releaseText } from './card.js';
import { getGame, MAX_RATING, putGame, removeGame, STATUSES } from './games.js';
import { detailsOf, needsDetails } from './sources.js';

let game;
let onSaved;

function drawFacts() {
  const source = game.id[0] === 's' ? 'Steam' : 'Wikipedia';
  $('game-facts').innerHTML = `${game.cover ? picture(game) : ''}<div>
    <p>${esc(joined([releaseText(game), game.developer]))}</p>
    <p>${esc((game.genres ?? []).slice(0, 5).join(', '))}</p>
    ${game.reason ? `<p><b>${esc(game.reason)}</b></p>` : ''}</div>
    ${game.about ? `<div class="about"><p>${esc(game.about)}</p>${game.url ? externalLink(game.url, `More on ${source}`) : ''}</div>` : ''}`;
  $('game-platforms').innerHTML = (game.platforms ?? []).map((p) => `<option value="${esc(p)}">`).join('');
}

export async function openGame(picked) {
  const saved = getGame(picked.id);
  game = saved ?? picked;
  $('game-title').textContent = game.title;
  $('game-status').innerHTML = segments('game-status', Object.entries(STATUSES), game.status ?? 'playing');
  $('game-hours').value = game.hours ?? '';
  $('game-rating').value = game.rating ?? '';
  $('game-platform').value = game.platform ?? '';
  $('game-notes').value = game.notes ?? '';
  $('game-save').textContent = saved ? 'Save' : 'Add to my games';
  $('game-remove').hidden = !saved;
  drawFacts();
  $('game').showModal();
  if (!needsDetails(game)) return;
  const details = (await detailsOf([game]).catch(() => ({})))[game.id];
  // Another game may have been opened while waiting.
  if (details && game.id === details.id) { game = { ...game, ...details }; drawFacts(); }
}

function saveGame(e) {
  e.preventDefault();
  const isNew = !getGame(game.id);
  const status = document.querySelector('[name=game-status]:checked').value;
  const saved = putGame({
    ...game, status, hours: Number($('game-hours').value) || null, rating: Number($('game-rating').value) || null,
    platform: $('game-platform').value.trim(), notes: $('game-notes').value.trim(),
  });
  if (!saved) return toast('This browser is not letting the site save. Check that you are not in a private tab.');
  $('game').close();
  toast(isNew ? `Added ${game.title} to ${STATUSES[status]}.` : `Saved ${game.title}.`);
  onSaved(status);
}

export function initSheet(saved) {
  onSaved = saved;
  closeOnOutsideTap('game');
  $('game-rating').innerHTML = `<option value="">Not rated</option>${Array.from({ length: MAX_RATING }, (_, i) => MAX_RATING - i).map((n) => `<option value="${n}">${n} out of ${MAX_RATING}</option>`).join('')}`;
  $('game-form').addEventListener('submit', saveGame);
  $('game-remove').addEventListener('click', () => {
    if (!confirm(`Remove ${game.title}, with its hours and notes?`)) return;
    removeGame(game.id);
    $('game').close();
  });
}
