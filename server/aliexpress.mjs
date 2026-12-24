// Offers on AliExpress. Most figures there are copies, so only sellers inside Europe who say it is official count.
const OFFICIAL = /\bofficial|\bgenuine\b|\blicen[sc]ed?\b/i;
const LOCAL = /localplus|miravia/; // how the site marks sellers that send from Europe
const FREE = /free_?shipping/i;

/** The JSON value that starts at `from`, which sits inside a longer script. */
function jsonAt(text, from) {
  let depth = 0, quoted = false;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true;
    else if (c === '[' || c === '{') depth++;
    else if ((c === ']' || c === '}') && !--depth) return JSON.parse(text.slice(from, i + 1));
  }
  return null;
}

export function aliExpressOffers(html) {
  const start = '"itemList":{"content":', at = html.indexOf(start);
  return (at < 0 ? [] : jsonAt(html, at + start.length) ?? []).flatMap(({ productId, title, prices, sellingPoints = [] }) => {
    const name = title?.displayTitle ?? '', { minPrice, currencyCode } = prices?.salePrice ?? {};
    const says = sellingPoints.map((p) => p.source).join(' ');
    if (!/^\d+$/.test(productId) || !minPrice || currencyCode !== 'EUR' || !/funko/i.test(name) || !OFFICIAL.test(name) || !LOCAL.test(says)) return [];
    return [{ site: 'AliExpress', title: name, about: '', total: minPrice, ...(FREE.test(says) && { shipping: 0 }), url: `https://www.aliexpress.com/item/${productId}.html` }];
  });
}

/** The search page, with prices in euros for Portugal. */
export const aliExpressPage = (words) => `https://www.aliexpress.com/w/wholesale-${words.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.html`;
export const IN_PORTUGAL = { cookie: 'aep_usuc_f=site=glo&c_tp=EUR&region=PT&b_locale=en_US' };
