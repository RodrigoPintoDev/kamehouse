// What a listing tells us about a Pop. Each trait is a list of rules and the first match wins,
// so supporting a new store or finish means adding one line here.
const firstMatch = (rules, fallback = null) => (text) => rules.find(([pattern]) => pattern.test(text ?? ''))?.[1] ?? fallback;

export const CHASE = 'Chase';
/** The series within one franchise. */
export const seriesOf = (text, franchise) => firstMatch(franchise.series)(text);

/** Lines with box numbers of their own, so their #111 is not the #111 of the main line. */
export const separateLineOf = firstMatch([
  [/pop!? towns?\b/i, 'Pop Town'],
  [/pop!? rides?\b|\(ride!?\)|, rides,|on gamakichi/i, 'Pop Ride'],
  [/live action|netflix|\blive s\d/i, 'Live action'],
]);

/** The ordinary Pops. Those of games have their own run of box numbers. */
export const GAMES = 'Pop Games';
const NOT_MAIN = /town|ride|cover|tees|pins|rocks|moment|deluxe|pez|minis|ornament|album|poster/i;
/** "Pop Movies" and "Pop Halo" are ordinary Pops too. */
export const isMainLine = (line) => line === 'Pop' || (line.startsWith('Pop ') && !NOT_MAIN.test(line));

const lineRule = firstMatch([
  [/bitty/i, 'Bitty Pop'],
  [/key\s*chain/i, 'Keychain'],
  [/advent|pocket pop/i, 'Pocket Pop'],
  [/build a scene|\bmoment\b/i, 'Moment'],
  [/[24][\s-]*pack|two[\s-]pack|\bvs\b/i, 'Multi-pack'],
]);
export const lineOf = (text, isGame = false) => lineRule(text) ?? (isGame ? GAMES : 'Pop');

/** Bigger than usual. "Pop! Super" is a size, "Super Saiyan" is not. */
export const sizeOf = firstMatch([
  [/\bjumbo\b|\b10\s*("|”|''|-?\s?inch)/i, 'Jumbo'],
  [/super[\s-]*sized|\(super\)|pop!? super:|\b6\s*("|”|''|-?\s?inch)/i, 'Super sized'],
  [/deluxe|\bdlx\b/i, 'Deluxe'],
]);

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
export const finishOf = (text) => finishRule(text.replace(/non-chase|chance (of|at)( a)? chase/gi, ''));

/** What makes a chase special, since "Chase" alone does not say: "Flocked and glow". */
export function chaseFinishOf(text) {
  const looks = ['chrome', 'flocked', 'diamond', 'pearl', 'metallic', 'glow'].filter((w) => (w === 'glow' ? /glow|gitd/i : new RegExp(w, 'i')).test(text));
  if (!looks.length) return null;
  const words = looks.join(' and ');
  return words[0].toUpperCase() + words.slice(1);
}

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
  [/alliance entertainment|\bAE\b/i, 'Alliance Entertainment'],
  [/evend/i, 'eVend'],
  [/toys "?r"? us/i, 'Toys R Us'],
  [/crunchyroll/i, 'Crunchyroll'],
  [/chrono toys/i, 'Chrono Toys'],
  [/dragons trading/i, 'Dragons Trading'],
  [/toystop/i, 'ToyStop'],
  [/funimation/i, 'Funimation'],
  [/anime expo/i, 'Anime Expo'],
  [/convention|wondercon|funkon|\bpax\b|nycc|sdcc|c2e2|eccc|dragon con|comic con|japan expo|entertainment expo|summer exclusive/i, 'Convention'],
  [/special edition|specialty series|gitd se/i, 'Special Edition'],
  [/\bexclusive|exclsuive/i, ANY_EXCLUSIVE],
]);
