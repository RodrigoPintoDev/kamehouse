// Offers on AliExpress. Sellers outside Europe are often cheaper, but most of their figures are copies. Those who do not
// even say that theirs is official are marked `unsure`, and only shown, never counted as the lowest price.
const OFFICIAL = /\bofficial|\bgenuine\b|\blicen[sc]ed?\b/i;
const EUROPE = /^(?:AT|BE|BG|CY|CZ|DE|DK|EE|ES|FI|FR|GR|HR|HU|IE|IT|LT|LU|LV|MT|NL|PL|PT|RO|SE|SI|SK)$/;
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
  return (at < 0 ? [] : jsonAt(html, at + start.length) ?? []).flatMap((item) => {
    const { productId, title, prices, sellingPoints = [] } = item;
    const name = title?.displayTitle ?? '', { minPrice, currencyCode } = prices?.salePrice ?? {};
    const says = sellingPoints.map((p) => p.source).join(' ');
    if (!/^\d+$/.test(productId) || !minPrice || currencyCode !== 'EUR' || !/funko/i.test(name)) return [];
    const from = decodeURIComponent(item.trace?.pdpParams?.pdp_cdi ?? '').match(/"shipFrom":"([A-Z]{2})"/)?.[1];
    const far = !EUROPE.test(from), unsure = !OFFICIAL.test(name);
    return [{ site: 'AliExpress', title: name, about: '', total: minPrice, ...(FREE.test(says) && { shipping: 0 }), ...(far && { far }), ...(unsure && { unsure }), url: `https://www.aliexpress.com/item/${productId}.html` }];
  });
}

/** The search page, with prices in euros for Portugal. */
export const aliExpressPage = (words) => `https://www.aliexpress.com/w/wholesale-${words.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.html`;
export const IN_PORTUGAL = { cookie: 'aep_usuc_f=site=glo&c_tp=EUR&region=PT&b_locale=en_US' };
