// Offers from eBay's official search. Without the keys EBAY_CLIENT_ID and EBAY_CLIENT_SECRET it is left out.
const API = 'https://api.ebay.com', TIMEOUT_MS = 10_000;
const SITES = ['EBAY_ES', 'EBAY_DE', 'EBAY_FR']; // there is no Portuguese eBay, and these list sellers from all over the EU
/** Only sellers inside the EU, so no customs, who send to Portugal. */
const FILTER = 'deliveryCountry:PT,itemLocationRegion:{EUROPEAN_UNION},price:[4],priceCurrency:EUR';
const BUYER = `contextualLocation=${encodeURIComponent('country=PT,zip=1000-001')}`; // Lisbon, only to work out the shipping
const FOR_PARTS = '7000';

const keys = () => [process.env.EBAY_CLIENT_ID, process.env.EBAY_CLIENT_SECRET];
export const hasEbay = () => keys().every(Boolean);

async function ask(path, options) {
  const res = await fetch(API + path, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${res.status} eBay ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

let pass = null;
async function token() {
  if (pass && pass.until > Date.now()) return pass.value;
  const answer = await ask('/identity/v1/oauth2/token', {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(keys().join(':')).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: `${API}/oauth/api_scope` }),
  });
  pass = { value: answer.access_token, until: Date.now() + (answer.expires_in - 300) * 1000 };
  return pass.value;
}

const euros = (money) => (money?.currency === 'EUR' ? Number(money.value) : null);

export function ebayOffers({ itemSummaries = [] }) {
  return itemSummaries.filter((i) => euros(i.price) && i.conditionId !== FOR_PARTS).map((i) => {
    const costs = (i.shippingOptions ?? []).map((s) => euros(s.shippingCost)).filter((n) => n != null);
    return { site: 'eBay', title: i.title, about: i.shortDescription ?? '', total: euros(i.price), ...(costs.length && { shipping: Math.min(...costs) }), url: i.itemWebUrl.split('?')[0] };
  });
}

/** Asks each eBay site. One that fails does not stop the others. */
export async function searchEbay(q) {
  const headers = { authorization: `Bearer ${await token()}`, 'x-ebay-c-enduserctx': BUYER };
  const query = new URLSearchParams({ q, filter: FILTER, sort: 'price', limit: '100' });
  const answers = await Promise.allSettled(SITES.map((site) => ask(`/buy/browse/v1/item_summary/search?${query}`, { headers: { ...headers, 'x-ebay-c-marketplace-id': site } })));
  const good = answers.filter((a) => a.status === 'fulfilled');
  if (!good.length) throw answers[0].reason;
  return good.flatMap((a) => ebayOffers(a.value));
}
