// Pop photos: the right size, backups when one is taken down, and a placeholder when there is none.
import { esc } from '../lib/dom.js';
import { standIn } from '../lib/images.js';
import { getPop } from './catalog.js';
import { markOf } from './marks.js';

export const MAX_SWIPES = 5; // photos on a card, the dialog has them all
const isWiki = (src) => src.includes('static.wikia.nocookie.net');

function sized(src, width) {
  if (isWiki(src)) return src.replace('/revision/latest', `/revision/latest/scale-to-width-down/${width}`);
  const url = new URL(src, location.href);
  if (url.host === 'cdn.shopify.com') url.searchParams.set('width', width);
  return url.href;
}
// The wiki only serves photos to pages that say who is asking. Shops do not need to know.
const policy = (src) => (isWiki(src) ? 'origin' : 'no-referrer');
/** The site keeps a copy of the cover of every Pop you have. */
export const keptPhoto = (p) => `/api/photo?pop=${encodeURIComponent(p.id)}`;
const placeholder = (p) => `<span class="none"><b>${p.number ?? 'Pop'}</b>No photo yet</span>`;

// Shows only part of a photo: percentages cut off the top, right, bottom and left.
const cropped = (crop) => (crop?.length ? ` style="object-view-box:inset(${crop.map((v) => `${Number(v)}%`).join(' ')})"` : '');
/** The width to ask for, so that the part that shows is sharp enough. */
const widthFor = (width, crop) => (crop?.length ? Math.round(width / (1 - (crop[1] + crop[3]) / 100)) : width);

/** Everything to swipe through: the figure, its glow, then the photos as they are. */
export function slidesOf(p) {
  const [first] = p.photos;
  return [{ src: first, crop: p.crop }, p.glow && !(p.glow.src === first && String(p.glow.crop) === String(p.crop ?? '')) && p.glow, ...p.photos.filter((src, i) => i || p.crop).map((src) => ({ src }))].filter((s) => s?.src);
}

/** A small photo on its own. */
export const thumb = (p) => `<img src="${esc(sized(p.images[0], widthFor(200, p.crop)))}"${cropped(p.crop)} alt="${esc(p.name)}" referrerpolicy="${policy(p.images[0])}">`;

/** The cover, in a strip that fillStrip() adds the other photos to. */
export const strip = (p, width) => `<span class="strip">${photo(p, width, { lazy: true })}</span>`;

/** Adds the other photos when a finger or mouse reaches the card, so a long list does not load them all. */
export function fillStrip(el, p, width) {
  if (el.dataset.full || !p.photos.length) return;
  el.dataset.full = 'yes';
  el.insertAdjacentHTML('beforeend', slidesOf(p).slice(1, MAX_SWIPES).map(({ src, crop }) => `<img src="${esc(sized(src, widthFor(width, crop)))}"${cropped(crop)} data-extra alt="" referrerpolicy="${policy(src)}" decoding="async">`).join(''));
}

export const photo = (p, width, { lazy = false } = {}) => (p.photos.length
  ? `<img src="${esc(sized(p.photos[0], widthFor(width, p.crop)))}"${cropped(p.crop)} data-pop="${esc(p.id)}" data-try="0" data-width="${width}" alt="" referrerpolicy="${policy(p.photos[0])}" decoding="async"${lazy ? ' loading="lazy"' : ''}>`
  : placeholder(p));

/** Shops take photos down. Work through the backups before giving up. */
export function replaceBrokenPhotos() {
  document.addEventListener('error', ({ target }) => {
    if (target.dataset && 'extra' in target.dataset) {
      target.closest('.photo')?.querySelector('.dots i:last-child:not(.on)')?.remove();
      target.remove();
      return;
    }
    if (!target.dataset?.pop) return;
    const p = getPop(target.dataset.pop);
    const next = Number(target.dataset.try) + 1;
    if (p.photos[next]) {
      target.dataset.try = next;
      target.removeAttribute('style');
      target.referrerPolicy = policy(p.photos[next]);
      target.src = sized(p.photos[next], target.dataset.width);
    } else if (markOf(p.id) === 'have' && !target.dataset.kept) {
      target.dataset.kept = 'yes';
      target.src = keptPhoto(p);
    } else standIn(target, placeholder(p), { src: sized(p.photos[0], target.dataset.width), policy: policy(p.photos[0]), dataset: { try: 0 } });
  }, true);
}

/** Every photo side by side, to swipe through. */
export const gallery = (p, width) => (p.photos.length
  ? `<div class="slides" tabindex="0" role="group" aria-label="Photos">${slidesOf(p).map(({ src, crop }, i) => `<img src="${esc(sized(src, widthFor(width, crop)))}"${cropped(crop)} data-slide="0" alt="Photo ${i + 1}" referrerpolicy="${policy(src)}" decoding="async"${i > 1 ? ' loading="lazy"' : ''}>`).join('')}</div>`
  : placeholder(p));
export { placeholder };
