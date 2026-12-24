// The panel for one game: what it is, and what you want to remember about it.
import { $, closeOnOutsideTap, esc, externalLink, joined, segments, toast } from '../lib/dom.js';
import { isUpcoming, picture, releaseText } from './card.js';
import { consoleChoices, consoleName } from './consoles.js';
import { getGame, MAX_RATING, putGame, removeGame, STATUSES } from './games.js';
import { detailsOf, needsDetails } from './sources.js';

let game;
let onSaved;

function drawFacts() {
  $('game-facts').innerHTML = `${game.cover ? picture(game) : ''}<div>
    <p>${esc(joined([releaseText(game), game.developer]))}</p>
    <p>${esc((game.genres ?? []).slice(0, 5).join(', '))}</p>
    ${game.reason ? `<p><b>${esc(game.reason)}</b></p>` : ''}</div>
    ${game.about ? `<div class="about"><p>${esc(game.about)}</p>${game.url ? externalLink(game.url, 'More') : ''}</div>` : ''}`;
}

/** Only these can be checked: Steam and the Nintendo eShop. */
const drawSale = () => { $('game-sale-row').hidden = !['', 'PC', 'Switch', 'Switch 2'].includes($('game-platform').value); };

const options = (names) => names.map((n) => `<option>${esc(n)}</option>`).join('');
function drawConsoles(chosen) {
  const { own, others } = consoleChoices(game.platforms, chosen);
  $('game-platform').innerHTML = `<option value=""></option>${own.length ? `${options(own)}<hr>` : ''}${options(others)}`;
  $('game-platform').value = chosen;
  drawSale();
}

export async function openGame(picked) {
  const saved = getGame(picked.id);
  game = saved ?? picked;
  $('game-title').textContent = game.title;
  $('game-status').innerHTML = segments('game-status', Object.entries(STATUSES), game.status ?? (isUpcoming(game) ? 'want' : 'playing'));
  $('game-hours').value = game.hours ?? '';
  $('game-rating').value = game.rating ?? '';
  const only = !saved && game.platforms?.length === 1 ? consoleName(game.platforms[0]) : '';
  drawConsoles(consoleName(game.platform || only));
  $('game-notes').value = game.notes ?? '';
  $('game-sale').checked = Boolean(game.sale);
  $('game-save').textContent = saved ? 'Save' : 'Add';
  $('game-remove').hidden = !saved;
  drawFacts();
  $('game').showModal();
  if (!needsDetails(game)) return;
  const details = (await detailsOf([game]).catch(() => ({})))[game.id];
  // Another game may have been opened while waiting.
  if (details && game.id === details.id) { game = { ...game, ...details }; drawFacts(); drawConsoles($('game-platform').value); }
}

function saveGame(e) {
  e.preventDefault();
  const isNew = !getGame(game.id);
  const status = document.querySelector('[name=game-status]:checked').value;
  const saved = putGame({
    ...game, status, hours: Number($('game-hours').value) || null, rating: Number($('game-rating').value) || null,
    platform: $('game-platform').value, notes: $('game-notes').value.trim(), sale: ($('game-sale').checked && !$('game-sale-row').hidden) || undefined,
  });
  if (!saved) return toast('This browser is not letting the site save. Check that you are not in a private tab.');
  $('game').close();
  toast(isNew ? `Added ${game.title} to ${STATUSES[status]}.` : `Saved ${game.title}.`);
  onSaved();
}

export function initSheet(saved) {
  onSaved = saved;
  closeOnOutsideTap('game');
  $('game-rating').innerHTML = `<option value=""></option>${Array.from({ length: MAX_RATING }, (_, i) => MAX_RATING - i).map((n) => `<option value="${n}">${n}/${MAX_RATING}</option>`).join('')}`;
  $('game-form').addEventListener('submit', saveGame);
  $('game-platform').addEventListener('change', drawSale);
  $('game-remove').addEventListener('click', () => {
    if (!confirm(`Remove ${game.title}, with its hours and notes?`)) return;
    removeGame(game.id);
    $('game').close();
  });
}
