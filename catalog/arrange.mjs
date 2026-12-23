// Picks the photo for the card and the one that shows the glow, from what is known about every photo.
import { CHASE } from './traits.mjs';

const isWiki = (src) => src.includes('nocookie.net');
const glows = (p) => /glow/i.test(`${p.finish ?? ''} ${p.chaseFinish ?? ''}`) || (p.finish === CHASE && !p.chaseFinish);
export const wantsGlow = (p) => glows(p) && !p.glow;

/** Lower is better. A figure on its own comes first and a closed box last. */
function rank(shape) {
  if (!shape) return 2;
  if (shape.kind === 'box') return 4;
  if (shape.glow && (!shape.crop || shape.crop === shape.glow || String(shape.crop) === String(shape.glow))) return 3;
  return { figure: 0, both: 1 }[shape.kind] ?? 2;
}

/** `shapes` maps addresses of photos to what photo-shape.mjs found. Sets `images`, `crop` and `glow` on every item. */
export function arrangePhotos(items, shapes) {
  const versions = Map.groupBy(items, (i) => `${i.franchise} ${i.number ?? i.id}`);
  for (const group of versions.values()) {
    for (const item of group) {
      const shared = (src) => group.some((other) => other !== item && other.images.includes(src));
      // With several versions, shops sometimes show the wrong one. The wiki does not.
      const score = (src) => rank(shapes[src]) + (group.length > 1 ? (shared(src) ? 5 : 0) - (isWiki(src) ? 1.5 : 0) : 0);
      const order = new Map(item.images.map((src, i) => [src, score(src) + i / 1000]));
      item.images.sort((a, b) => order.get(a) - order.get(b));
      item.crop = shapes[item.images[0]]?.crop ?? null;
      const lit = glows(item) && (item.images.find((src) => shapes[src]?.glow && !shared(src)) ?? item.images.find((src) => shapes[src]?.glow));
      item.glow = lit ? { src: lit, crop: shapes[lit].glow } : null;
    }
  }
  return items;
}
