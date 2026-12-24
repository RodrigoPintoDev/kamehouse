// Refreshes data/offers.json, what shops ask for each Pop. Runs on a schedule in GitHub Actions.
import { readFile, writeFile } from 'node:fs/promises';
import { readOffers } from '../sources/offers.mjs';

const at = (name) => new URL(`../data/${name}.json`, import.meta.url);
const read = async (name, fallback) => JSON.parse(await readFile(at(name), 'utf8').catch(() => fallback));

const { items } = await read('pops', '{"items":[]}');
const offers = await readOffers(items, await read('offers', '{}'));
await writeFile(at('offers'), `${JSON.stringify(offers, null, 1)}\n`);
console.log(`${Object.keys(offers).length} Pops for sale in shops`);
