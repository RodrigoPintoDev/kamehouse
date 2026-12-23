// Downloads small versions of photos and finds out what they show.
import sharp from 'sharp';
import { shapeOf } from '../catalog/photo-shape.mjs';

const SIZE = 160;
const AT_ONCE = 4; // the wiki turns away anyone who asks for hundreds at once
const SITE = 'https://mykamehouse.vercel.app/'; // the wiki only serves photos to pages that say who is asking

function sized(src, width) {
  if (src.includes('nocookie.net')) return src.replace('/revision/latest', `/revision/latest/scale-to-width-down/${width}`);
  const url = new URL(src);
  if (url.host === 'cdn.shopify.com') url.searchParams.set('width', width);
  return url.href;
}

export async function download(src, width) {
  const res = await fetch(sized(src, width), { headers: src.includes('nocookie.net') ? { referer: SITE } : {}, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(res.status);
  return Buffer.from(await res.arrayBuffer());
}

async function shapeAt(src) {
  const { data, info } = await sharp(await download(src, SIZE)).resize(SIZE, SIZE, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#fff' }).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return shapeOf(data, info.width, info.height);
}

/** Looks at photos until time is up. The ones that fail are left out, to be tried again another time. */
export async function shapesOf(sources, budgetMs) {
  const queue = [...sources], shapes = {}, end = Date.now() + budgetMs;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (queue.length && Date.now() < end) {
      const src = queue.shift();
      try { shapes[src] = await shapeAt(src); } catch { /* another time */ }
    }
  }));
  return shapes;
}
