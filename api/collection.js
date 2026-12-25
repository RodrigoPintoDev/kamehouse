// Finds the Pops of any franchise by name, for the "Add collection" button.
// With no name it answers with the titles it can suggest. Answers are cached for a day.
import { franchiseFromName } from '../catalog/franchises.mjs';
import { shapesOf } from '../server/shapes.mjs';
import { quickSources } from '../sources/index.mjs';
import { wikiTitles } from '../sources/wiki.mjs';

const MAX = 1500;
const LOOK_MS = 12_000; // at the photos
const WIKI_MS = 25_000, SOURCE_MS = 9000; // a busy shop can ask to wait for minutes, and someone is waiting here

const inTime = (answer, ms) => Promise.race([answer, new Promise((_, reject) => { setTimeout(reject, ms, new Error('Too slow')); })]);

export default async function handler(req, res) {
  const name = String(req.query.name ?? '').replace(/\s+/g, ' ').trim();
  if (name && !/^[\p{L}\p{N}][\p{L}\p{N} .:'&!-]{1,39}$/u.test(name)) return res.status(400).json({ error: 'Not a name' });
  try {
    res.setHeader('cache-control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    if (!name) return res.status(200).json({ titles: await wikiTitles() });
    const franchise = franchiseFromName(name);
    const results = await Promise.allSettled(quickSources.map((s, i) => inTime(s.read([franchise]), i ? SOURCE_MS : WIKI_MS)));
    // The wiki is the backbone. Without it the answer would be partial, and a partial answer must not be cached.
    if (results[0].status === 'rejected') throw results[0].reason;
    const records = results.flatMap((r) => r.value ?? []).slice(0, MAX);
    const shapes = await shapesOf(new Set(records.flatMap((r) => r.images)), LOOK_MS);
    return res.status(200).json({ slug: franchise.slug, records, shapes });
  } catch {
    res.setHeader('cache-control', 'no-store');
    return res.status(502).json({ error: 'The sources did not answer' });
  }
}
