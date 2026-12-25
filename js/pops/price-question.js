// The question for ChatGPT about the lowest price of one Pop.
import { isMainLine } from '../../catalog/traits.mjs';
const euros = (n) => `€${n.toFixed(2)}`;

function versionOf(p) {
  if (/chase/i.test(p.finish ?? '')) return `It must be the Chase version${p.chaseFinish ? ` (${p.chaseFinish})` : ''}. Leave out ordinary ones, "non chase" and "chance of a chase".`;
  if (p.finish) return `It must be the ${p.finish} version, not the ordinary one.`;
  return 'I want the ordinary version, not a Chase or another special finish.';
}

/** `offers` are the ones the site found, cheapest first. */
export function priceQuestion(p, offers = []) {
  const best = offers.find((o) => !o.unsure);
  return [
    `Search the web for the lowest price today for this Funko Pop, delivered to Portugal: ${p.name}${p.number ? ` #${p.number}` : ''}, ${p.franchise}${p.line && !isMainLine(p.line) ? `, ${p.line}` : ''}${p.exclusive ? `, ${p.exclusive}` : ''}.`,
    versionOf(p),
    'Look at Wallapop, eBay, Vinted, OLX, My Pop Mania, Amazon, Fnac and trustworthy European shops. New or used, with or without its box, but official and in good condition.',
    best && `Best I have so far: ${euros(best.total + (best.shipping ?? 0))} at ${best.site}, ${best.shipping == null ? 'shipping not included' : 'shipping included'} (${best.url}). Try to beat it.`,
    'List the 5 cheapest, with price, shipping to Portugal, total and a direct link. Only list offers you opened and that are for sale now, and say so when you could not check something. Add discount codes or free shipping offers that work today.',
  ].filter(Boolean).join('\n');
}
