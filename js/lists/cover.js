// One anime or manga in the list, and the words that differ between the two.
import { esc, externalLink, plural } from '../lib/dom.js';
import { titleOf } from './taste.js';

const STATUS = { PLANNING: 'Planning', PAUSED: 'Paused', COMPLETED: 'Completed', DROPPED: 'Dropped' };
export const MEDIA = {
  anime: { title: 'Anime', unit: 'Episode', total: (m) => m.episodes, statuses: { CURRENT: 'Watching', REPEATING: 'Rewatching', ...STATUS } },
  manga: { title: 'Manga', unit: 'Chapter', total: (m) => m.chapters, statuses: { CURRENT: 'Reading', REPEATING: 'Rereading', ...STATUS } },
};

function timeUntil(airingAt) {
  const hours = (airingAt * 1000 - Date.now()) / 36e5;
  if (hours < 0) return 'New episode out';
  if (hours < 1) return 'Next in under an hour';
  return `Next in ${hours < 24 ? plural(Math.round(hours), 'hour') : plural(Math.round(hours / 24), 'day')}`;
}

function progressText({ progress }, total, unit) {
  if (progress) return total ? `${progress} of ${total}` : `${unit} ${progress}`;
  return total ? plural(total, unit.toLowerCase()) : '';
}

/** `label` says where it is on the list, for search results. */
export function cover(entry, type, label = '') {
  const { media, status, progress, score } = entry;
  const { unit, total: totalOf } = MEDIA[type];
  const total = totalOf(media);
  const done = status === 'COMPLETED';
  const text = done ? '' : progressText(entry, total, unit);
  const percent = total ? Math.min(100, (progress / total) * 100) : 0;
  const hasBar = !done && status !== 'PLANNING'; // an empty one keeps the titles in line
  const next = ['CURRENT', 'REPEATING'].includes(status) && media.nextAiringEpisode;
  return `<li>${externalLink(media.siteUrl, `
    <img src="${esc(media.coverImage.large)}" alt="" loading="lazy" decoding="async">
    ${hasBar ? `<div class="bar"${total && progress ? '' : ' style="visibility:hidden"'}><i style="width:${percent}%"></i></div>` : ''}
    <h2>${esc(titleOf(media))}</h2>
    ${label ? `<p>${label}</p>` : ''}${text ? `<p>${text}</p>` : ''}${score ? `<p>${score}/10</p>` : ''}
    ${next ? `<p class="next">${timeUntil(next.airingAt)}</p>` : ''}`)}</li>`;
}
