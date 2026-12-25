// Funko's own page for each franchise: the newest official products.
import { franchises } from '../catalog/franchises.mjs';
import { createRecord } from '../catalog/record.mjs';
import { decode } from '../catalog/text.mjs';
import { figureName } from '../catalog/title.mjs';
import { finishOf, lineOf, separateLineOf, seriesOf } from '../catalog/traits.mjs';
import { getText } from './http.mjs';

const PAGES = 'https://funko.com/fandoms/';
const GROUPS = ['anime-manga', 'video-games', 'movies-tv', 'animation-cartoons', 'comics-superheroes', 'horror', 'music']; // where a series nobody described may be
const NOT_A_POP = /tee\b|t-shirt|\bpin\b|wallet|ornament|advent|backpack|plush|blind|mystery/i;

const parseJson = (text) => { try { return JSON.parse(text); } catch { return null; } };

export function parseFunkoPage(html, franchise, isGame = false) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(([, json]) => parseJson(json))
    .filter((data) => data?.['@type'] === 'ItemList')
    .flatMap((data) => data.itemListElement ?? [])
    .map(({ item }) => item)
    .filter((item) => item?.['@type'] === 'Product' && !NOT_A_POP.test(decode(item.name)))
    .map((item) => {
      const name = decode(item.name);
      return createRecord({
        from: 'funko',
        franchise: franchise.name,
        itemNo: String(item.sku),
        name: figureName(name.replace(/^Pop! Art Covers/i, '').replace(franchise.superSized ?? '', ''), [franchise]),
        series: seriesOf(name, franchise) ?? (franchise.series.length === 1 ? franchise.series[0][1] : null),
        line: /bitty/i.test(name) ? 'Bitty Pop' : separateLineOf(name) ?? lineOf(name, isGame),
        finish: finishOf(name),
        premium: /premium/i.test(`${name} ${item['@id']}`),
        preorder: /pre-?order|presale/i.test(`${item.offers?.availability} ${item.brand?.name}`),
        images: [].concat(item.image ?? []).slice(0, 1),
        url: item['@id'],
      });
    })
    .filter((p) => p.name);
}

/** The pages of a franchise. One that does not exist has nothing for sale. */
async function readPages(franchise) {
  if (franchise.funkoPage === null) return [];
  const paths = franchise.funkoPage ? [franchise.funkoPage] : franchises.includes(franchise) ? [`anime-manga/${franchise.slug}`] : GROUPS.map((g) => `${g}/${franchise.slug}`);
  const pages = await Promise.all(paths.map(async (path) => parseFunkoPage(await getText(`${PAGES}${path}/`).catch((err) => { if (err.status === 404 && paths.length > 1) return ''; throw err; }), franchise, path.startsWith('video-games/'))));
  return pages.flat();
}

export const funko = {
  name: 'funko.com',
  read: async (list) => (await Promise.all(list.map(readPages))).flat(),
};
