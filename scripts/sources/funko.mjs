// Funko's own Dragon Ball page: the newest official products.
import { createRecord } from '../catalog/record.mjs';
import { decode } from '../catalog/text.mjs';
import { cleanName } from '../catalog/title.mjs';
import { finishOf, lineOf, seriesOf } from '../catalog/traits.mjs';
import { getText } from './http.mjs';

const PAGE = 'https://funko.com/fandoms/anime-manga/dragon-ball/';
const NOT_A_POP = /tee\b|t-shirt|\bpin\b|wallet|ornament|advent|backpack|plush|blind|mystery/i;

const parseJson = (text) => { try { return JSON.parse(text); } catch { return null; } };

export function parseFunkoPage(html) {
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
        itemNo: String(item.sku),
        name: cleanName(name.replace(/^Pop! Art Covers/i, '')),
        series: seriesOf(name),
        line: lineOf(name),
        finish: finishOf(name),
        preorder: /preorder|presale/i.test(item.offers?.availability ?? ''),
        images: [].concat(item.image ?? []).slice(0, 1),
        url: item['@id'],
      });
    });
}

export const funko = { name: 'funko.com', read: async () => parseFunkoPage(await getText(PAGE)) };
