import { funko } from './funko.mjs';
import { shopify } from './shopify.mjs';
import { wiki } from './wiki.mjs';

// Order matters: the wiki comes first because it knows every version of a box number.
// To add a Shopify shop, add a line. Keep to small sections, big shops block full scans.
export const sources = [
  wiki,
  funko,
  shopify({ host: 'www.popcollectibles.ca', collections: ['dragon-ball', 'one-piece', 'naruto'], numberInBody: true }),
  shopify({ host: 'chalicecollectibles.com', seriesInTitle: true }),
  shopify({ host: 'www.thetoytemple.com', collections: ['dragon-ball-items', 'one-piece-items', 'naruto-items'], seriesInTitle: true }),
  shopify({ host: 'www.fugitivetoys.com', collections: ['anime'], seriesInTitle: true }),
  shopify({ host: '7bucksapop.com', collections: ['anime', 'animation-1'], seriesInTitle: true, trailingNumber: true }),
];
