import { slug } from './text.mjs';

// The collections on the shelf. To add another, describe it here and give its shop sections in sources/index.mjs.
export const franchises = [
  {
    name: 'Dragon Ball',
    slug: 'dragon-ball',
    match: /dragon\s*ball|\bdb[zs]\b/i,
    series: [
      [/daima/i, 'Daima'],
      [/ball\s*gt\b|\bdbgt\b/i, 'GT'],
      [/ball\s*(z\s*)?:?\s*super|\bdbs\b|\bbroly the movie|super hero/i, 'Super'],
      [/ball\s*z|\bdbz\b/i, 'Z'],
      [/dragon\s*-?ball|\bdb\b/i, 'Dragon Ball'],
    ],
    // How often a description mentions each series, for shops that leave it out of the title.
    mentions: { Daima: /daima/gi, GT: /ball gt|\bGT\b/g, Super: /ball super/gi, Z: /ball z/gi },
    // Removed from listing titles to leave the character's name.
    inTitles: [
      [/dragon\s*ball\s*(z|gt|daima)?\s*(super(?!\s+(saiyan|hercule|trunks|vegeta|buu|android|baby|yi)))?\s*:?\s*(broly( the movie)?\s*(-|:)?|super hero)?/i, ' '],
      [/\bdb[zs]\b:?/i, ' '],
    ],
  },
  {
    name: 'One Piece',
    slug: 'one-piece',
    match: /one\s*piece/i,
    superSized: /\bsuper\b/i, // "Pop! Super" is a size here, not part of a name
    series: [[/one\s*piece/i, 'One Piece']],
    inTitles: [[/(shonen jump\s*)?one\s*piece\s*[:-]?/gi, ' ']],
  },
  {
    name: 'Naruto',
    slug: 'naruto',
    match: /naruto|boruto/i,
    series: [[/boruto/i, 'Boruto'], [/shippuden/i, 'Shippuden'], [/naruto/i, 'Naruto']],
    // "Naruto" is also a character, so on its own it only goes when a separator follows.
    inTitles: [[/^\s*naruto\s+(?=naruto)/i, ''], [/boruto\s*:?\s*naruto next generations?\s*[:-]?/i, ' '], [/naruto\s*:?\s*shippuden\s*[:-]?/i, ' '], [/(^|\s)naruto\s*(:|\s-)\s/i, ' ']],
  },
  {
    name: 'Elder Scrolls',
    slug: 'elder-scrolls',
    funkoPage: null, // funko.com has none
    match: /elder\s*scrolls|skyrim/i,
    searches: ['skyrim', 'elder scrolls'], // sellers name either
    series: [[/skyrim/i, 'Skyrim'], [/online|morrowind/i, 'Online']],
    inTitles: [[/(the\s*)?elder\s*scrolls(\s*v\b)?\s*[:-]?(\s*online)?(\s*[:-]?\s*(skyrim|morrowind))?\s*[:-]?|skyrim\s*[:-]?/gi, ' ']],
  },
  {
    name: 'Elden Ring',
    slug: 'elden-ring',
    funkoPage: 'video-games/elden-ring',
    match: /elden\s*ring/i,
    series: [[/elden\s*ring/i, 'Elden Ring']],
    inTitles: [[/elden\s*ring\s*[:-]?/gi, ' ']],
  },
];

/** What to type on other sites to find a franchise. */
export const searchesFor = (name) => franchises.find((f) => f.name === name)?.searches ?? [name.toLowerCase()];

export const franchiseOf = (text, list = franchises) => list.find((f) => f.match.test(text ?? '')) ?? null;

const ACCENTED = { a: '[aàáâãä]', e: '[eèéêë]', i: '[iìíîï]', o: '[oòóôõöō]', u: '[uùúûüū]', c: '[cç]', n: '[nñ]' };
/** A franchise nobody described here, made from its name alone. Used for collections added on the site. */
export function franchiseFromName(name) {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
  // Accents are often left out: "Pokemon".
  const letters = (word) => [...word.normalize('NFD').replace(/[\u0300-\u036f]/g, '')].map((c) => ACCENTED[c.toLowerCase()] ?? c).join('');
  const pattern = words.map(letters).join('[^\\p{L}\\p{N}]*');
  return {
    name,
    slug: slug(name),
    match: new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?![\\p{L}\\p{N}])`, 'iu'),
    series: [],
    inTitles: [[new RegExp(`${pattern}\\s*[:-]?`, 'giu'), ' ']],
  };
}
