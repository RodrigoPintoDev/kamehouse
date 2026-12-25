// Where to buy one Pop: the lowest prices right now, and a search on the sites that cannot be read.
import { askChat } from '../lib/chat.js';
import { esc, externalLink } from '../lib/dom.js';
import { priceQuestion } from './price-question.js';
import { priceHistory } from './price-history.js';
import { delivered, euros, keepPrices, lowestOf } from './prices.js';

const FROM = 4; // euros, which leaves out protectors and stickers
const words = (p) => encodeURIComponent(['funko', p.name.replace(/\s*\(.*?\)|\s*\d+"/g, ''), p.number, p.finish].filter(Boolean).join(' '));
const SITES = [
  ['Wallapop', (q) => `https://pt.wallapop.com/search?keywords=${q}&order_by=price_low_to_high&min_sale_price=${FROM}`],
  ['My Pop Mania', (q, p) => `https://www.mypopmania.pt/search?q=${encodeURIComponent([p.name.replace(/\s*\(.*?\)/g, ''), p.number].filter(Boolean).join(' '))}`],
  ['Temu', (q) => `https://www.temu.com/search_result.html?search_key=${q}`],
  ['eBay', (q) => `https://www.ebay.ie/sch/i.html?_nkw=${q}&_sop=15&LH_BIN=1&_udlo=${FROM}`],
];
export const shopLinks = (p) => `<div class="cheapest"><h3>Cheapest now</h3><ul id="offers"><li>Looking.</li></ul>${priceHistory(p.id)}${SITES.map(([name, address]) => externalLink(address(words(p), p), name)).join('')}<button type="button" class="solid" id="ask-price">Ask ChatGPT</button></div>`;

/** Shops say what shipping costs, second-hand sites only at the checkout. */
const row = (o) => `<li>${externalLink(o.url, `<b>${euros(delivered(o))}</b><span>${esc(o.site)}, ${o.shipping == null ? 'plus shipping' : 'delivered'}${o.preorder ? ', pre-order' : ''}${o.loose ? ', no box' : ''}${o.far ? ', from outside Europe' : ''}${o.unsure ? ', may be a copy' : ''}<small>${esc(o.title)}</small></span>`)}</li>`;

/** Fills in the prices, unless another Pop was opened in the meantime. `only` says no other version has its box number. */
export async function loadOffers(p, only) {
  const list = document.getElementById('offers');
  let html, offers = [];
  document.getElementById('ask-price').onclick = () => askChat('chatgpt', priceQuestion(p, offers));
  try {
    const res = await fetch(`api/prices?${new URLSearchParams({ id: p.id, name: p.name, from: p.franchise, number: p.number ?? '', finish: p.finish ?? '', look: p.chaseFinish ?? '', only: only ? '1' : '' })}`);
    if (!res.ok) throw new Error(res.status);
    ({ offers } = await res.json());
    if (lowestOf(offers)) keepPrices({ [p.id]: { ...lowestOf(offers), at: new Date().toISOString().slice(0, 10) } }, true);
    html = offers.map(row).join('') || '<li>None for sale right now.</li>';
  } catch { html = '<li>The prices did not load.</li>'; }
  if (list.isConnected) list.innerHTML = html;
}
