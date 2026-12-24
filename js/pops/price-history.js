// A small line with how the lowest price of a wanted Pop moved.
import { esc } from '../lib/dom.js';
import { euros, pastPrices } from './prices.js';

const WIDTH = 300, HEIGHT = 48, EDGE = 6;
const dayText = (day) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** `past` is [[day, price], ...], oldest first, with a step wherever the price changed. */
export function historyLine(past, today = new Date().toISOString().slice(0, 10)) {
  if (past.length < 2) return '';
  const prices = past.map(([, price]) => price), low = Math.min(...prices), high = Math.max(...prices);
  if (low === high) return '';
  const from = Date.parse(past[0][0]), span = Math.max(1, Date.parse(today) - from);
  const x = (day) => EDGE + ((Date.parse(day) - from) / span) * (WIDTH - 2 * EDGE);
  const y = (price) => EDGE + ((high - price) / (high - low)) * (HEIGHT - 2 * EDGE);
  const path = past.map(([day, price], i) => (i ? `H${x(day).toFixed(1)}V${y(price).toFixed(1)}` : `M${x(day).toFixed(1)} ${y(price).toFixed(1)}`)).join('');
  const last = past.at(-1), text = `Lowest ${euros(low)}, highest ${euros(high)} since ${dayText(past[0][0])}`;
  const areas = past.map(([day, price], i) => { const end = past[i + 1]?.[0] ?? today; return `<rect x="${x(day).toFixed(1)}" y="0" width="${Math.max(8, x(end) - x(day)).toFixed(1)}" height="${HEIGHT}"><title>${esc(`${euros(price)} from ${dayText(day)}`)}</title></rect>`; }).join('');
  return `<figure class="history"><svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${esc(text)}"><path d="${path}H${WIDTH - EDGE}"/><circle cx="${WIDTH - EDGE}" cy="${y(last[1]).toFixed(1)}" r="4"/>${areas}</svg><figcaption>${esc(text)}</figcaption></figure>`;
}
export const priceHistory = (id) => historyLine(pastPrices(id));
