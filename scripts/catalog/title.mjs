// Turns a listing title into a clean figure name, and names into keys that can be compared.
import { decode, fixSpelling, replaceAll, squash } from './text.mjs';

const PROTECTOR = / in PopShield Protector$/i;
const NOISE = /\bproto\b|prototype|pop mart|\bsigned\b|signature series|mega box|select (figure|set|pin)|mystery|one random|\bpin\b|wave|\((common|common chase)\) bundle|advent calendar|chance at|6 pop|autographed|protector$/i;
/** Listings that are not a single collectable Pop. */
export const isNoise = (title) => NOISE.test(title.replace(PROTECTOR, '').replace(/kamehameha wave/i, ''));

// Bracketed notes about the edition or shop, as opposed to part of the name.
const EDITION_NOTE = /exclusive|pre-order|^town$|exclsuive|chase|common|sticker|convention|edition|nycc|sdcc|c2e2|expo|gitd|glow|metallic|chrome|flocked|previews|specialty|styles may|premium|\bplus\b|charting|#\d|^\d+$|2-pack|two pack|bundle|^gt$|^dragon ball$/i;

const BRAND = [
  [PROTECTOR, ''],
  [/funko\s*(pop|bitty pop)?!?\s*name:/i, ''],
  [/chalice (nycc shared )?exclusive:?/i, ''],
  [/^bitty pop! & accessories(.*?) & keychain/i, '$1 with keychain'],
  [/^(bitty )?pop! keychain/i, ''],
  [/^bitty pop!/i, ''],
  [/advent pocket pop!/i, ''],
  [/pocket pop! keychain|pocket keychain/i, ''],
  [/funko\s*(bitty\s*)?pop!?( & accessory)?:?( anime:| animation| singles:)?/i, ''],
  [/\b(pop!\s*)?vinyl figure\b/gi, ''],
  [/\bpop!/gi, ''],
  [/(\d+(\.\d+)?)"\s*(vinyl\s*)?figure/i, ''],
];
const FRANCHISE = [
  [/dragon\s*ball\s*(z|gt|daima)?\s*(super(?!\s+(saiyan|hercule|trunks|vegeta|buu|android|baby|yi)))?\s*:?\s*(broly( the movie)?\s*(-|:)?|super hero)?/i, ' '],
  [/\bdb[zs]\b:?/i, ' '],
];
const NUMBER_AND_EDITION = [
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
export const cleanName = (title) =>
  replaceAll(fixSpelling(replaceAll(decode(title), [...BRAND, ...FRANCHISE, ...NUMBER_AND_EDITION])), PUNCTUATION).trim();

const FILLER = new Set('art cover covers with and in the a of pop dragon ball z gt dbz dbs db vs son base wave figure s'.split(' '));
const SAIYAN_FORMS = [
  [/ssgss|super saiyan god super saiyan|super saiyan blue/g, 'ssblue'],
  [/super saiyan god|\bssg\b/g, 'ssgod'],
  [/super saiyan (\d)|\bss(\d)\b/g, (_, a, b) => `ss${a ?? b}`],
  [/super saiyan|\bss\b/g, 'ss'],
];
/** The words that identify a figure, in a fixed order: "Goku (Super Saiyan)" equals "SS Goku". */
export function nameKey(name) {
  const words = squash(replaceAll(name.toLowerCase(), SAIYAN_FORMS).replace(/[^a-z0-9]+/g, ' ')).split(' ');
  return [...new Set(words.filter((w) => w && !FILLER.has(w)))].sort().join(' ');
}
