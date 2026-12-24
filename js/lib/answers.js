// Reads recommendations out of an AI chat's answer, whichever way it came back.
const MAX = 20;
const tidy = (text) => text.replace(/[*_`]+/g, '').replace(/^\s*(?:[-•]|\d+[.)])\s*/, '').trim();
const decode = (text) => { try { return decodeURIComponent(text); } catch { return text; } };

/** Reads a link such as #suggest=Title~reason|Title~reason, or lines of "Title | reason". Returns [title, reason] pairs. */
export function parseAnswer(text) {
  const link = text.match(/#suggest[a-z-]*=([^\s)\]>"]+)/)?.[1];
  const pairs = link
    ? decode(link.replace(/\+/g, ' ')).split('|').map((item) => item.split('~'))
    : text.replace(/!\[[^\]]*\]\([^)]*\)/g, '').split('\n').filter((line) => line.includes('|') && !/^[\s|:-]+$/.test(line)).map((line) => line.replace(/^\s*\|/, '').split('|'));
  const seen = new Set();
  return pairs.map(([title = '', reason = '']) => [tidy(title).slice(0, 120), tidy(reason).slice(0, 240)])
    .filter(([title]) => title && !/^(title|anime|game)$/i.test(title) && !seen.has(title.toLowerCase()) && seen.add(title.toLowerCase()))
    .slice(0, MAX);
}
