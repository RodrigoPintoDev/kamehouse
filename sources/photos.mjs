// Looks for photos of Pops that no other source has one for, by searching a shop that sells older Pops.
import { similarNames } from '../catalog/match.mjs';
import { finishOf } from '../catalog/traits.mjs';
import { figureName } from '../catalog/title.mjs';
import { getJson, pause } from './http.mjs';

const SHOP = 'https://www.sweetsandgeeks.com';
const AT_MOST = 30; // searches in one run

// Found by hand, where the shop's search does not lead to them.
const KNOWN = {
  'pop-156-metallic': 'https://cdn.shopify.com/s/files/1/0293/1857/8251/products/SuperSaiyanGodSuperSaiyanVegeta.jpg?v=1615361174',
  'pop-1999-standard': 'https://cdn.shopify.com/s/files/1/0293/1857/8251/files/Super_Saiyan_Goku_Art_Toys_2__medium_d2a61252-4b7e-4e39-99e0-f0efc89a9ba4.png?v=1761233839',
};

const isSame = (product, pop) => new RegExp(`#${pop.number}\\b`).test(product.title) && /funko/i.test(product.title)
  && finishOf(product.title) === pop.finish && similarNames(figureName(product.title) ?? '', pop.name);

/** Adds the photos to the items it is given. A failed search is tried again on the next run. */
export async function findPhotos(items) {
  for (const pop of items.filter((p) => !p.images.length && p.number).slice(0, AT_MOST)) {
    if (KNOWN[pop.id]) { pop.images = [KNOWN[pop.id]]; continue; }
    const words = encodeURIComponent(`${pop.name} ${pop.number}`);
    const found = await getJson(`${SHOP}/search/suggest.json?q=${words}&resources[type]=product&resources[limit]=6`).catch(() => null);
    const product = found?.resources.results.products.find((p) => p.image && isSame(p, pop));
    if (product) pop.images = [product.image];
    await pause(300);
  }
}
