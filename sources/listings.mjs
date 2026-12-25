// Pops of a series that a European shop sells. New series show up in shops, with their box numbers, before the wiki has them.
import { createRecord } from '../catalog/record.mjs';
import { figureName } from '../catalog/title.mjs';
import { exclusiveOf, finishOf, lineOf, separateLineOf, sizeOf } from '../catalog/traits.mjs';
import { listingsOf } from './offers.mjs';

export function recordOf({ title, preorder, url, image }, franchise) {
  const number = Number(title.match(/(?<![\d.,])\d{1,4}(?![\d.,])/g)?.at(-1)) || null;
  const name = figureName(title.replace(/\breserva\b/i, '').replace(number ? new RegExp(`\\b${number}\\b`) : /$^/, ' '), [franchise]);
  if (!name || !number || !/funko/i.test(title) || !franchise.match.test(title)) return null;
  return createRecord({ franchise: franchise.name, number, name, line: separateLineOf(title) ?? lineOf(title), size: sizeOf(title), finish: finishOf(title), exclusive: exclusiveOf(title), preorder, images: image ? [image] : [], url });
}

export const listings = {
  name: 'dreamspop.com',
  read: async (list) => (await Promise.all(list.map(async (f) => (await listingsOf(f.name)).map((l) => recordOf(l, f)).filter(Boolean)))).flat(),
};
