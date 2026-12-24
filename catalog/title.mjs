// Turns a listing title into a clean figure name, and names into keys that can be compared.
import { franchises } from './franchises.mjs';
import { decode, fixSpelling, replaceAll, squash } from './text.mjs';

const PROTECTOR = / in PopShield Protector$/i;
const NOISE = /\bcustom\b|bootleg|replica|unofficial|\bfake\b|fan[ -]?made|inspired by|glitter globe|\bsoda\b|labubu|lanyard|\bproto\b|prototype|pop mart|\bsigned\b|signature series|mega box|select (figure|set|pin)|mystery|one random|\bpin\b|wave|\((common|common chase)\) bundle|advent calendar|blind box|complete set|sealed display|display (case|hidden)|plush|chance at|6 pop|autographed|protector$/i;
/** Listings that are not a single collectable Pop. */
export const isNoise = (title) => NOISE.test(title.replace(PROTECTOR, '').replace(/kamehameha wave/i, ''));

// Bracketed notes about the edition or shop, as opposed to part of the name.
const EDITION_NOTE = /exclusive|pre-order|^town$|exclsuive|chase|common|sticker|convention|edition|nycc|sdcc|c2e2|expo|gitd|glow|metallic|chrome|flocked|previews|specialty|styles may|premium|\bplus\b|charting|#\d|^\d+$|2-pack|two pack|bundle|^pr$|^bitty$|^gt$|^dragon ball$/i;

const BRAND = [
  [PROTECTOR, ''],
  [/funko\s*(pop|bitty pop)?!?\s*name:/i, ''],
  [/chalice ([\w ]+ shared )?exclusive:?/i, ''],
  [/\b(live )?S\d{1,2}:/i, ''], // the release wave
  [/(funko\s*)?pop!?\s*(rides?|towns?)( figure| deluxe)?:?/i, ''],
  [/^bitty pop! & accessories(.*?) & keychain/i, '$1 with keychain'],
  [/^(bitty )?pop! keychain/i, ''],
  [/^bitty pop!/i, ''],
  [/advent pocket pop!/i, ''],
  [/pocket pop! keychain|pocket keychain/i, ''],
  [/funko\s*(bitty\s*)?pop!?( & accessory)?:?( anime:| animation| singles:| games:)?/i, ''],
  [/\b(pop!\s*)?vinyl figure\b/gi, ''],
  [/\bpop!/gi, ''],
  [/^\s*bitty\s(?!box)/i, ''],
  [/\s+keychain$/i, ''],
  [/(\d+(\.\d+)?)"\s*(vinyl\s*)?figure/i, ''],
];
const wordsOf = (list) => list.flatMap((f) => f.inTitles);
const NUMBER_AND_EDITION = [
  [/^[\s:]*premium\s/i, ' '],
  [/\blive action\b|, rides,/i, ' '],
  [/\(#?\d+\)|#\s?\d+|\[\d+\]/g, ' '],
  [/[([]([^)\]]*)[)\]]/g, (_, note) => (EDITION_NOTE.test(note) ? ' ' : `(${note.trim()})`)],
  [/\b(toy temple|box\s*lunch|hot topic|gamestop|entertainment earth|funko shop|funko special edition|px previews|px|vrare|previews|ee|nycc \d+ shared convention|metallic convention)\s*exclusive\b/gi, ' '],
  [/,?\s*\b(glow[- ]in[- ]the[- ]dark|gitd|flocked|metallic|glow)\b/gi, ' '],
  [/-\s*(chase bundle|common|pr sticker|pre-release sticker|specialty series)( with pr sticker)?/gi, ' '],
  [/\b(chase bundle|pr sticker|chase|exclusive|t-shirt bundle|common)\b/gi, ' '],
  [/\s\d{3,4}\s*(-.*)?$/, ' '],
];
const PUNCTUATION = [
  [/w\/\s*/g, 'with '],
  [/\bwith\s+\(/g, '('],
  [/\s+/g, ' '],
  [/\s+([,)])/g, '$1'],
  [/\(\s*\)/g, ''],
  [/^[\s,:&-]+|[\s,:&-]+$/g, ''],
];
export const cleanName = (title, list = franchises) =>
  replaceAll(fixSpelling(replaceAll(decode(title), [...BRAND, ...wordsOf(list), ...NUMBER_AND_EDITION])), PUNCTUATION).trim();

/** The figure's name, or null when the listing is not one figure. */
export function figureName(title, list) {
  const name = isNoise(title) ? '' : cleanName(title, list);
  return name && !/\bbundle\b/i.test(name) ? name : null;
}

const FILLER = new Set('arc poster deluxe bounty art cover covers with and in the a of pop dragon ball z gt dbz dbs db vs son base wave figure s'.split(' '));
const SAIYAN_FORMS = [
  [/ssgss|super saiyan god super saiyan|super saiyan blue/g, 'ssblue'],
  [/super saiyan god|\bssg\b/g, 'ssgod'],
  [/super saiyan (\d)|\bss(\d)\b/g, (_, a, b) => `ss${a ?? b}`],
  [/super saiyan|\bss\b/g, 'ss'],
  [/\b\d+("|-inch)/g, ' '], // sizes
];
/** The words that identify a figure, in a fixed order: "Goku (Super Saiyan)" equals "SS Goku". */
export function nameKey(name) {
  const words = squash(replaceAll(name.toLowerCase(), SAIYAN_FORMS).replace(/[^a-z0-9]+/g, ' ')).split(' ');
  return [...new Set(words.filter((w) => w && !FILLER.has(w)))].sort().join(' ');
}
