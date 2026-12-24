// Offers for places that sell second-hand Pops, from Portuguese blogs that write about them.
import { createHash } from 'node:crypto';
import { decode } from '../catalog/text.mjs';
import { getText } from './http.mjs';

const FEEDS = ['https://echoboomer.pt/tag/vinted/feed/', 'https://echoboomer.pt/tag/wallapop/feed/', 'https://echoboomer.pt/feed/', 'https://poupaeganha.pt/feed/'];
const PLACE = /\b(vinted|wallapop|funko)\b/i;
const OFFER = /\bportes\b|\benvios? (?:gr[aá]tis|gratuitos?)|gr[aá]tis|\bdescontos?\b|\bcup(?:ão|ao|ões|oes)\b|\bpromo(?:ção|cao|ções|coes)\b|\bcampanha\b|-\s?\d+\s?%/i;
const KEEP_DAYS = 30;

const field = (item, name) => decode((item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? '').replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '')).trim();

/** The offers in one feed. Everything else those blogs write is left out. */
export function dealsIn(xml) {
  return xml.split('<item>').slice(1).flatMap((item) => {
    const title = field(item, 'title'), link = field(item, 'link'), at = new Date(field(item, 'pubDate'));
    if (!PLACE.test(title) || !OFFER.test(title) || !link.startsWith('https://') || Number.isNaN(at.getTime())) return [];
    return [{ id: `deal:${createHash('sha256').update(link).digest('hex').slice(0, 12)}`, at: at.toISOString().slice(0, 10), title: title.slice(0, 160), text: new URL(link).host.replace(/^www\./, ''), link }];
  });
}

/** Adds what is new to the saved offers and forgets the old ones. A blog that does not answer is skipped. */
export async function readDeals(saved, today) {
  const feeds = await Promise.allSettled(FEEDS.map(getText));
  const found = feeds.flatMap((f) => (f.status === 'fulfilled' ? dealsIn(f.value) : []));
  const oldest = new Date(Date.parse(today) - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  return [...new Map([...saved, ...found].map((d) => [d.id, d])).values()].filter((d) => d.at >= oldest).sort((a, b) => b.at.localeCompare(a.at));
}
