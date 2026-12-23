// Refreshes data/pops.json. Runs on a schedule in GitHub Actions.
import { readFile, writeFile } from 'node:fs/promises';
import { franchises } from '../catalog/franchises.mjs';
import { merge } from '../catalog/merge.mjs';
import { sources } from '../sources/index.mjs';
import { euroRates } from '../sources/rates.mjs';
import { choosePhotos } from './photos.mjs';

const FILE = new URL('../data/pops.json', import.meta.url);
const WEEK_MS = 7 * 864e5;

async function readSources() {
  const results = await Promise.allSettled(sources.map((s) => s.read(franchises)));
  return results.flatMap((result, i) => {
    if (result.status === 'fulfilled') {
      console.log(`${sources[i].name}: ${result.value.length}`);
      return result.value;
    }
    console.warn(`${sources[i].name}: failed, keeping what we have (${result.reason.message})`);
    return [];
  });
}

const saved = JSON.parse(await readFile(FILE, 'utf8').catch(() => '{"items":[]}'));
const incoming = await readSources();
if (!incoming.length) {
  console.error('Every source failed.');
  process.exit(1);
}
const today = new Date().toISOString().slice(0, 10);
const { items, ignored } = merge(saved.items, incoming, today, '', await euroRates());
await choosePhotos(items, today);
const changed = JSON.stringify(items) !== JSON.stringify(saved.items);
const stale = !saved.checked || Date.parse(today) - Date.parse(saved.checked) >= WEEK_MS;
if (changed || stale) await writeFile(FILE, JSON.stringify({ checked: today, items }, null, 1) + '\n');

for (const { name } of franchises) console.log(`${name}: ${items.filter((i) => i.franchise === name).length}`);
console.log(`${items.length} Pops, ${items.length - saved.items.length} new, ${items.filter((i) => !i.images.length).length} without a photo, ${items.filter((i) => i.price).length} with a price, ${ignored.length} vague listings ignored`);
if (process.env.VERBOSE) for (const p of ignored) console.log('  ignored:', p.name, p.finish ?? '', p.url);
