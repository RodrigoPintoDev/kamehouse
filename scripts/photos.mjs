// The photo part of the daily update: looks at new photos, searches for glow photos and picks the cover of each Pop.
import { readFile, writeFile } from 'node:fs/promises';
import { arrangePhotos, wantsGlow } from '../catalog/arrange.mjs';
import { shapesOf } from '../server/shapes.mjs';
import { addKnownPhotos, findGlowPhotos, findPhotos } from '../sources/photos.mjs';

// Remembers what every photo shows, so each is only looked at once.
const FILE = new URL('../data/photo-shapes.json', import.meta.url);
const BUDGET_MS = 90_000;

export async function choosePhotos(items, today) {
  const { shapes, searched } = JSON.parse(await readFile(FILE, 'utf8').catch(() => '{"shapes":{},"searched":{}}'));
  const look = async (sources) => Object.assign(shapes, await shapesOf(sources.filter((src) => !shapes[src]), BUDGET_MS));
  addKnownPhotos(items, shapes);
  await findPhotos(items);
  await look([...new Set(items.flatMap((i) => i.images))]);
  arrangePhotos(items, shapes);

  const found = await findGlowPhotos(items.filter(wantsGlow), searched, today);
  await look(found.flatMap(([, photos]) => photos));
  for (const [pop, photos] of found) pop.images.push(...photos.filter((src) => shapes[src]?.glow).slice(0, 1));
  arrangePhotos(items, shapes);

  const used = new Set(items.flatMap((i) => i.images));
  const lines = Object.entries(shapes).filter(([src]) => used.has(src)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([src, shape]) => `${JSON.stringify(src)}:${JSON.stringify(shape)}`);
  await writeFile(FILE, `{"searched":${JSON.stringify(searched)},"shapes":{\n${lines.join(',\n')}\n}}\n`);
}
