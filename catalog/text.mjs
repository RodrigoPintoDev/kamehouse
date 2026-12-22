// Small text helpers shared by every source.
const ENTITIES = { amp: '&', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', rsquo: "'" };
const SPELLING = [[/\bjiece\b/gi, 'Jeice'], [/\bapperance\b/gi, 'Appearance'], [/tornament/gi, 'Tournament'], [/\bchi[\s-]?chi\b/gi, 'Chi-Chi'], [/\bHIT\b/g, 'Hit']];

export const replaceAll = (text, rules) => rules.reduce((s, [pattern, value]) => s.replace(pattern, value), text);
export const squash = (text) => text.replace(/\s+/g, ' ').trim();
export const fixSpelling = (text) => replaceAll(text, SPELLING);
export const decode = (text) => (text ?? '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
export const stripTags = (html) => (html ?? '').replace(/<[^>]+>/g, ' ');
export const plain = (html) => squash(decode(stripTags(html)));
export const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
