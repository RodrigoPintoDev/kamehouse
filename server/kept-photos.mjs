// Keeps a copy of the cover of every owned Pop, because shops take photos down.
import { get, list, put } from '@vercel/blob';
import sharp from 'sharp';
import { download } from './shapes.mjs';

const FOLDER = 'photos/';
const WIDTH = 700;
const AT_ONCE = 4;
const SOURCES = /^https:\/\/(cdn\.shopify\.com|static\.wikia\.nocookie\.net|([\w-]+\.)*funko\.com)\//; // ids and addresses of added collections come from the browser
const pathOf = (id) => `${FOLDER}${id}.webp`;
export const isPopId = (id) => typeof id === 'string' && /^[a-z0-9-]{1,120}$/.test(id);

/** The cover, or else the next photo that can be copied. */
async function cover({ images, crop }) {
  let original, used;
  for (const src of images.filter((i) => SOURCES.test(i))) {
    original = await download(src, WIDTH).catch(() => null);
    if (original) { used = src; break; }
  }
  if (!original) throw new Error('No photo could be copied');
  const photo = sharp(original).flatten({ background: '#fff' });
  if (crop?.length && used === images[0]) {
    const { width, height } = await photo.metadata();
    const [top, right, bottom, left] = crop.map((v) => v / 100);
    photo.extract({ left: Math.round(width * left), top: Math.round(height * top), width: Math.round(width * (1 - left - right)), height: Math.round(height * (1 - top - bottom)) });
  }
  return photo.resize(WIDTH, WIDTH, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
}

async function keptIds() {
  const ids = new Set();
  for (let cursor, more = true; more;) {
    const page = await list({ prefix: FOLDER, cursor, limit: 1000 });
    page.blobs.forEach((b) => ids.add(b.pathname.slice(FOLDER.length, -'.webp'.length)));
    ({ cursor, hasMore: more } = page);
  }
  return ids;
}

/** Copies the photos that are not kept yet, until time is up. The rest follow the next day. */
export async function keepPhotos(pops, budgetMs) {
  const end = Date.now() + budgetMs, kept = await keptIds();
  const queue = pops.filter((p) => isPopId(p.id) && !kept.has(p.id) && p.images?.length);
  let count = 0;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (queue.length && Date.now() < end) {
      const pop = queue.shift();
      try { await put(pathOf(pop.id), await cover(pop), { access: 'private', allowOverwrite: true, contentType: 'image/webp' }); count++; } catch (err) { console.warn(pop.id, err.message); }
    }
  }));
  return count;
}

export async function keptPhoto(id) {
  const found = await get(pathOf(id), { access: 'private' });
  return found?.stream ? Buffer.from(await new Response(found.stream).arrayBuffer()) : null;
}
