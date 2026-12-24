// Refreshes data/deals.json. Runs on a schedule in GitHub Actions.
import { readFile, writeFile } from 'node:fs/promises';
import { readDeals } from '../sources/deals.mjs';

const FILE = new URL('../data/deals.json', import.meta.url);
const saved = JSON.parse(await readFile(FILE, 'utf8').catch(() => '[]'));
const deals = await readDeals(saved, new Date().toISOString().slice(0, 10));
await writeFile(FILE, JSON.stringify(deals, null, 1) + '\n');
console.log(`${deals.length} offers`);
