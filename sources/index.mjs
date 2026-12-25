import { funko } from './funko.mjs';
import { listings } from './listings.mjs';
import { shopify } from './shopify.mjs';
import { wiki } from './wiki.mjs';

const popCollectibles = shopify({ host: 'www.popcollectibles.ca', sectionFor: (f) => f.slug, numberInBody: true, country: 'CA', currency: 'CAD' });

/** Enough for a collection added on the site, where someone is waiting. */
export const quickSources = [wiki, funko, popCollectibles, listings];

// Order matters: the wiki comes first because it knows every version of a box number.
// To add a Shopify shop, add a line. Keep to small sections, big shops block full scans.
export const sources = [
  wiki,
  funko,
  popCollectibles,
  shopify({ host: 'chalicecollectibles.com', seriesInTitle: true }),
  shopify({ host: 'www.thetoytemple.com', sectionFor: (f) => `${f.slug}-items`, seriesInTitle: true }),
  shopify({ host: 'www.fugitivetoys.com', collections: ['anime'], seriesInTitle: true }),
  shopify({ host: '7bucksapop.com', collections: ['anime', 'animation-1'], seriesInTitle: true, trailingNumber: true }),
];
