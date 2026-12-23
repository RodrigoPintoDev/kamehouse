// Funko's own page for each franchise: the newest official products.
import { createRecord } from '../catalog/record.mjs';
import { decode } from '../catalog/text.mjs';
import { figureName } from '../catalog/title.mjs';
import { finishOf, lineOf, separateLineOf, seriesOf } from '../catalog/traits.mjs';
import { getText } from './http.mjs';

const PAGES = 'https://funko.com/fandoms/anime-manga/';
const NOT_A_POP = /tee\b|t-shirt|\bpin\b|wallet|ornament|advent|backpack|plush|blind|mystery/i;

const parseJson = (text) => { try { return JSON.parse(text); } catch { return null; } };

export function parseFunkoPage(html, franchise) {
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
        line: /bitty/i.test(name) ? 'Bitty Pop' : separateLineOf(name) ?? lineOf(name),
        finish: finishOf(name),
        premium: /premium/i.test(`${name} ${item['@id']}`),
        preorder: /preorder|presale/i.test(item.offers?.availability ?? ''),
        images: [].concat(item.image ?? []).slice(0, 1),
        url: item['@id'],
      });
    })
    .filter((p) => p.name);
}

export const funko = {
  name: 'funko.com',
  async read(franchises) {
    const pages = await Promise.all(franchises.map(async (f) => parseFunkoPage(await getText(`${PAGES}${f.slug}/`), f)));
    return pages.flat();
  },
};
