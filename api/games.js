// Finds games on Steam, which does not let web pages ask it directly, and among older console games.
import { searchConsoles } from '../server/consoles.mjs';

const STORE = 'https://store.steampowered.com/api';
const EXTRAS = /soundtrack|\bost\b|artbook|art book|\bdemo\b|season pass|\bdlc\b|playtest|wallpaper|supporter pack/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const getJson = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(res.status);
  return res.json();
};

/** "24 Feb, 2017" and "Feb 24, 2017" become 2017-02-24. Anything vaguer becomes a year. */
function dateOf(text = '') {
  const year = text.match(/\b(19|20)\d\d\b/)?.[0] ?? '';
  const month = MONTHS.indexOf(text.match(/[a-z]{3}/i)?.[0].toLowerCase()) + 1;
  const day = text.match(/\b\d{1,2}\b/)?.[0];
  return year && month && day ? `${year}-${String(month).padStart(2, '0')}-${day.padStart(2, '0')}` : year;
}

const decode = (text = '') => text.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&(lt|gt);/g, (_, s) => (s === 'lt' ? '<' : '>')).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const PLATFORMS = { windows: 'Windows', mac: 'macOS', linux: 'Linux' };
const shared = (id, image) => ({ id: `s${id}`, cover: image?.split('?')[0] ?? null, url: `https://store.steampowered.com/app/${id}/` });

async function search(q) {
  const { items = [] } = await getJson(`${STORE}/storesearch/?cc=us&l=en&term=${encodeURIComponent(q)}`);
  return items.filter((i) => i.type === 'app' && !EXTRAS.test(i.name)).slice(0, 6).map((i) => ({ ...shared(i.id, i.tiny_image), title: i.name, released: '' }));
}

async function details(id) {
  const data = (await getJson(`${STORE}/appdetails?l=en&appids=${id}`))[id]?.data;
  if (!data) return [];
  return [{
    ...shared(id, data.header_image), title: data.name, about: decode(data.short_description), released: dateOf(data.release_date?.date),
    genres: (data.genres ?? []).map((g) => g.description), developer: (data.developers ?? []).join(', '),
    platforms: Object.keys(PLATFORMS).filter((p) => data.platforms?.[p]).map((p) => PLATFORMS[p]),
  }];
}

export default async function handler(req, res) {
  const q = String(req.query.q ?? '').trim().slice(0, 80), id = String(req.query.id ?? '');
  if (!q && !/^\d{1,9}$/.test(id)) return res.status(400).json({ error: 'Nothing to look for' });
  try {
    const games = q ? [...searchConsoles(q), ...await search(q).catch(() => [])] : await details(id);
    res.setHeader('cache-control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json({ games });
  } catch (err) {
    console.error(err);
    res.setHeader('cache-control', 'no-store');
    return res.status(502).json({ error: 'The search did not work' });
  }
}
