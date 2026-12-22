// What a listing tells us about a Pop. Each trait is a list of rules and the first match wins,
// so supporting a new store or finish means adding one line here.
const firstMatch = (rules, fallback = null) => (text) => rules.find(([pattern]) => pattern.test(text ?? ''))?.[1] ?? fallback;

export const CHASE = 'Chase';
export const isDragonBall = (text) => /dragon\s*ball|\bdb[zs]\b/i.test(text);

export const seriesOf = firstMatch([
  [/daima/i, 'Daima'],
  [/ball\s*gt\b|\bdbgt\b/i, 'GT'],
  [/ball\s*(z\s*)?:?\s*super|\bdbs\b|\bbroly the movie|super hero/i, 'Super'],
  [/ball\s*z|\bdbz\b/i, 'Z'],
  [/dragon\s*-?ball|\bdb\b/i, 'Dragon Ball'],
]);

export const lineOf = firstMatch([
  [/bitty/i, 'Bitty Pop'],
  [/key\s*chain/i, 'Keychain'],
  [/advent|pocket pop/i, 'Pocket Pop'],
  [/build a scene|\bmoment\b/i, 'Moment'],
  [/[24][\s-]*pack|two[\s-]pack|\bvs\b/i, 'Multi-pack'],
], 'Pop');

const finishRule = firstMatch([
  [/\bchase\b/i, CHASE],
  [/gold\s*chrome/i, 'Gold chrome'],
  [/red\s*chrome/i, 'Red chrome'],
  [/chrome/i, 'Chrome'],
  [/flocked/i, 'Flocked'],
  [/diamond/i, 'Diamond'],
  [/pearl/i, 'Pearlescent'],
  [/metallic/i, 'Metallic'],
  [/glow|gitd/i, 'Glow'],
]);
export const finishOf = (text) => finishRule(text.replace(/non-chase/gi, ''));

export const ANY_EXCLUSIVE = 'Exclusive';
export const exclusiveOf = firstMatch([
  [/chalice/i, 'Chalice Collectibles'],
  [/toy temple/i, 'Toy Temple'],
  [/box\s*lunch/i, 'BoxLunch'],
  [/hot topic/i, 'Hot Topic'],
  [/gamestop/i, 'GameStop'],
  [/entertainment earth|\bEE exclusive/i, 'Entertainment Earth'],
  [/funko shop/i, 'Funko Shop'],
  [/\bfye\b|f\.y\.e/i, 'FYE'],
  [/target/i, 'Target'],
  [/previews|\bpx\b/i, 'PX Previews'],
  [/vrare/i, 'VRare'],
  [/galactic toys/i, 'Galactic Toys'],
  [/aaa anime/i, 'AAA Anime'],
  [/walmart/i, 'Walmart'],
  [/amazon/i, 'Amazon'],
  [/loot\s*crate/i, 'Loot Crate'],
  [/insider club/i, 'Funko Insider Club'],
  [/over 9000\.com/i, 'Over9000.com'],
  [/bam!/i, 'BAM!'],
  [/alliance entertainment/i, 'Alliance Entertainment'],
  [/evend/i, 'eVend'],
  [/toys "?r"? us/i, 'Toys R Us'],
  [/funimation/i, 'Funimation'],
  [/anime expo/i, 'Anime Expo'],
  [/convention|nycc|sdcc|c2e2|eccc|dragon con|comic con|japan expo|entertainment expo|summer exclusive/i, 'Convention'],
  [/special edition|specialty series|gitd se/i, 'Special Edition'],
  [/\bexclusive|exclsuive/i, ANY_EXCLUSIVE],
]);
