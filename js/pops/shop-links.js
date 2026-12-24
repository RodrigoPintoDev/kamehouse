// Searches for one Pop on second-hand sites, cheapest first. The sites do not let other sites read their prices.
import { externalLink } from '../lib/dom.js';

const FROM = 4; // euros, which leaves out protectors and stickers
const words = (p) => encodeURIComponent(['funko', p.name.replace(/\s*\(.*?\)/g, ''), p.number, p.finish].filter(Boolean).join(' '));
const SITES = [
  ['Wallapop', (q) => `https://pt.wallapop.com/search?keywords=${q}&order_by=price_low_to_high&min_sale_price=${FROM}`],
  ['Vinted', (q) => `https://www.vinted.pt/catalog?search_text=${q}&order=price_low_to_high&price_from=${FROM}&currency=EUR`],
  ['eBay', (q) => `https://www.ebay.ie/sch/i.html?_nkw=${q}&_sop=15&LH_BIN=1&_udlo=${FROM}`],
];
export const shopLinks = (p) => `<div class="cheapest"><h3>Cheapest first</h3>${SITES.map(([name, address]) => externalLink(address(words(p)), name)).join('')}</div>`;
