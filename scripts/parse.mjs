// Turns messy shop titles into comparable records. No network access in here.

const ENTITIES = { amp: '&', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', rsquo: "'" };
export const decode = (s) =>
  (s ?? '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
export const plain = (html) => decode((html ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export function seriesOf(text) {
  if (/daima/i.test(text)) return 'Daima';
  if (/ball\s*gt\b|\bdbgt\b/i.test(text)) return 'GT';
  if (/ball\s*(z\s*)?:?\s*super|\bdbs\b|\bbroly the movie|super hero/i.test(text)) return 'Super';
  if (/ball\s*z|\bdbz\b/i.test(text)) return 'Z';
  if (/dragon\s*-?ball|\bdb\b/i.test(text)) return 'Dragon Ball';
  return null;
}

export function lineOf(text) {
  if (/bitty/i.test(text)) return 'Bitty Pop';
  if (/key\s*chain/i.test(text)) return 'Keychain';
  if (/advent|pocket pop/i.test(text)) return 'Pocket Pop';
  if (/build a scene|\bmoment\b/i.test(text)) return 'Moment';
  if (/[24][\s-]*pack|two[\s-]pack|\bvs\b/i.test(text)) return 'Multi-pack';
  return 'Pop';
}

export function finishOf(text) {
  const t = text.replace(/non-chase/gi, '');
  if (/\bchase\b/i.test(t)) return 'Chase';
  if (/gold\s*chrome/i.test(t)) return 'Gold chrome';
  if (/red\s*chrome/i.test(t)) return 'Red chrome';
  if (/chrome/i.test(t)) return 'Chrome';
  if (/flocked/i.test(t)) return 'Flocked';
  if (/diamond/i.test(t)) return 'Diamond';
  if (/pearl/i.test(t)) return 'Pearlescent';
  if (/metallic/i.test(t)) return 'Metallic';
  if (/glow|gitd/i.test(t)) return 'Glow';
  return null;
}

const STORES = [
  [/chalice/i, 'Chalice Collectibles'], [/toy temple/i, 'Toy Temple'], [/box\s*lunch/i, 'BoxLunch'],
  [/hot topic/i, 'Hot Topic'], [/gamestop/i, 'GameStop'], [/entertainment earth|\bEE exclusive/i, 'Entertainment Earth'],
  [/funko shop/i, 'Funko Shop'], [/\bfye\b|f\.y\.e/i, 'FYE'], [/target/i, 'Target'], [/previews|\bpx\b/i, 'PX Previews'],
  [/vrare/i, 'VRare'], [/galactic toys/i, 'Galactic Toys'], [/aaa anime/i, 'AAA Anime'], [/walmart/i, 'Walmart'], [/amazon/i, 'Amazon'],
  [/loot\s*crate/i, 'Loot Crate'], [/insider club/i, 'Funko Insider Club'], [/over 9000\.com/i, 'Over9000.com'], [/bam!/i, 'BAM!'],
  [/alliance entertainment/i, 'Alliance Entertainment'], [/evend/i, 'eVend'], [/toys "?r"? us/i, 'Toys R Us'], [/funimation/i, 'Funimation'], [/anime expo/i, 'Anime Expo'],
  [/convention|nycc|sdcc|c2e2|eccc|dragon con|comic con|japan expo|entertainment expo|summer exclusive/i, 'Convention'],
  [/special edition|specialty series|gitd se/i, 'Special Edition'], [/\bexclusive|exclsuive/i, 'Exclusive'],
];
export const exclusiveOf = (text) => STORES.find(([re]) => re.test(text))?.[1] ?? null;

// Things that turn up in the feeds but are not a single collectable Pop.
export const isNoise = (title) =>
  /\bproto\b|prototype|pop mart|\bsigned\b|signature series|mega box|select (figure|set|pin)|mystery|one random|\bpin\b|wave|\((common|common chase)\) bundle|advent calendar|chance at|6 pop|autographed|protector$/i
    .test(title.replace(/ in PopShield Protector$/i, '').replace(/kamehameha wave/i, ''));

const DROP_GROUP = /exclusive|pre-order|^town$|exclsuive|chase|common|sticker|convention|edition|nycc|sdcc|c2e2|expo|gitd|glow|metallic|chrome|flocked|previews|specialty|styles may|premium|\bplus\b|charting|#\d|^\d+$|2-pack|two pack|bundle|^gt$|^dragon ball$/i;

export function cleanName(title) {
  let s = decode(title)
    .replace(/ in PopShield Protector$/i, '')
    .replace(/funko\s*(pop|bitty pop)?!?\s*name:/i, '')
    .replace(/chalice (nycc shared )?exclusive:?/i, '')
    .replace(/^bitty pop! & accessories(.*?) & keychain/i, '$1 with keychain').replace(/^(bitty )?pop! keychain/i, '').replace(/^bitty pop!/i, '')
    .replace(/advent pocket pop!/i, '').replace(/pocket pop! keychain|pocket keychain/i, '')
    .replace(/funko\s*(bitty\s*)?pop!?( & accessory)?:?( anime:| animation| singles:)?/i, '')
    .replace(/\b(pop!\s*)?vinyl figure\b/gi, '').replace(/\bpop!/gi, '')
    .replace(/(\d+(\.\d+)?)"\s*(vinyl\s*)?figure/i, '')
    .replace(/dragon\s*ball\s*(z|gt|daima)?\s*(super(?!\s+(saiyan|hercule|trunks|vegeta|buu|android|baby|yi)))?\s*:?\s*(broly( the movie)?\s*(-|:)?|super hero)?/i, ' ')
    .replace(/\bdb[zs]\b:?/i, ' ')
    .replace(/\(#?\d+\)|#\s?\d+|\[\d+\]/g, ' ')
    .replace(/[([]([^)\]]*)[)\]]/g, (m, g) => (DROP_GROUP.test(g) ? ' ' : `(${g.trim()})`))
    .replace(/\b(toy temple|box\s*lunch|hot topic|gamestop|entertainment earth|funko shop|funko special edition|px previews|px|vrare|previews|ee|nycc \d+ shared convention|metallic convention)\s*exclusive\b/gi, ' ')
    .replace(/,?\s*\b(glow[- ]in[- ]the[- ]dark|gitd|flocked|metallic|glow)\b/gi, ' ')
    .replace(/-\s*(chase bundle|common|pr sticker|pre-release sticker|specialty series)( with pr sticker)?/gi, ' ')
    .replace(/\b(chase bundle|pr sticker|chase|exclusive|t-shirt bundle|common)\b/gi, ' ')
    .replace(/\s\d{3,4}\s*(-.*)?$/, ' ')
    .replace(/w\/\s*/g, 'with ').replace(/\bwith\s+\(/g, '(')
    .replace(/\bjiece\b/gi, 'Jeice').replace(/\bapperance\b/i, 'Appearance').replace(/\bchi[\s-]?chi\b/i, 'Chi-Chi')
    .replace(/\s+/g, ' ').replace(/\s+([,)])/g, '$1').replace(/\(\s*\)/g, '');
  return s.replace(/^[\s,:&-]+|[\s,:&-]+$/g, '').trim();
}

const STOP = new Set('art cover covers with and in the a of pop dragon ball z gt dbz dbs db vs son base wave figure s'.split(' '));
export function tokens(name) {
  return [...new Set(name.toLowerCase()
    .replace(/ssgss|super saiyan god super saiyan|super saiyan blue/g, 'ssblue')
    .replace(/super saiyan god|\bssg\b/g, 'ssgod')
    .replace(/super saiyan (\d)|\bss(\d)\b/g, (_, a, b) => `ss${a ?? b}`)
    .replace(/super saiyan|\bss\b/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
    .filter((w) => w && !STOP.has(w)))].sort();
}
export const nameKey = (item) => `${item.line}|${item.finish ?? ''}|${tokens(item.name).join(' ')}`;

const bodySeries = (text) => {
  const hits = { Daima: /daima/gi, GT: /ball gt|\bGT\b/g, Super: /ball super/gi, Z: /ball z/gi };
  const best = Object.entries(hits).map(([k, re]) => [k, (text.match(re) ?? []).length]).sort((a, b) => b[1] - a[1])[0];
  return best[1] ? best[0] : null;
};

export function fromShopify(product, shop) {
  const title = decode(product.title);
  const tags = [].concat(product.tags ?? []).join(', ');
  const body = plain(product.body_html);
  const about = `${title} ${tags} ${product.vendor} ${product.product_type}`;
  if (!/dragon\s*ball|\bdb[zs]\b/i.test(about) || !/funko|\bpop\b/i.test(about) || isNoise(title)) return null;
  const heading = body.match(/name:\s*(.{0,140})/i)?.[1] ?? '';
  const number =
    title.match(/#\s?(\d{1,4})\b/)?.[1] ?? title.match(/\[(\d{1,4})\]/)?.[1] ??
    (shop.trailingNumber ? title.match(/Dragon Ball.*?\s(\d{2,4})\b/i)?.[1] : null) ??
    (shop.numberInBody ? heading.match(/#(\d{1,4})\b/)?.[1] ?? body.match(/box number:\s*#(\d+)/i)?.[1] : null);
  const line = lineOf(title);
  return {
    number: number && line !== 'Keychain' ? Number(number) : null,
    itemNo: body.match(/funko item number:\s*(\d{4,6})/i)?.[1] ?? null,
    name: cleanName(title),
    series: (shop.seriesInTitle ? seriesOf(title) : null) ?? (/ball gt/i.test(tags) ? 'GT' : null) ?? bodySeries(body),
    line: /pop! town/i.test(about) ? 'Pop Town' : line,
    finish: finishOf(title),
    exclusive: exclusiveOf(`${title} ${tags}`),
    preorder: /pre-?order/i.test(`${title} ${tags}`),
    images: (product.images ?? []).slice(0, 1).map((i) => i.src),
    url: `https://${shop.host}/products/${product.handle}`,
  };
}

const NOT_A_POP = /tee\b|t-shirt|\bpin\b|wallet|ornament|advent|backpack|plush/i;

export function fromFunkoPage(html) {
  const out = [];
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let data;
    try { data = JSON.parse(json); } catch { continue; }
    if (data['@type'] !== 'ItemList') continue;
    for (const { item } of data.itemListElement ?? []) {
      if (item?.['@type'] !== 'Product') continue;
      const name = decode(item.name);
      if (NOT_A_POP.test(name.replace(/pop!/i, '')) || /blind|mystery/i.test(name)) continue;
      out.push({
        number: null, itemNo: String(item.sku), name: cleanName(name.replace(/^Pop! Art Covers/i, '')), series: seriesOf(name), line: lineOf(name), finish: finishOf(name),
        exclusive: null, preorder: /preorder|presale/i.test(item.offers?.availability ?? ''), images: [].concat(item.image ?? []).slice(0, 1), url: item['@id'], official: true,
      });
    }
  }
  return out;
}

const FINISH_WORDS = /\b(gitd|glow[- ]in[- ]the[- ]dark)\b/gi;
const tidyName = (s) => s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/\bchi\s?chi\b/i, 'Chi-Chi').replace(/\bjiece\b/i, 'Jeice').replace(/\bHIT\b/, 'Hit').replace(/tornament/i, 'Tournament')
  .replace(/\s+/g, ' ').trim();

function variantOf(note) {
  const text = tidyName(note).replace(FINISH_WORDS, 'Glow');
  if (/\bchase\b/i.test(text)) return 'Chase';
  const first = text.split(/\s+-\s+|\s*\/\s*/)[0].trim();
  if (/chrome/i.test(first)) return first.replace(/chrome/i, 'chrome');
  const finish = finishOf(text);
  if (finish) return finish;
  if (!first || /^(ori\w+|regular|standard)$/i.test(first) || exclusiveOf(first)) return null;
  return first;
}

/** Reads the wikitext of the Funko Wiki "Pop! Animation" tables. */
export function fromWiki(wikitext) {
  const [singles, packs = ''] = wikitext.split(/==\s*Pop! Animation Multi-packs List\s*==/);
  const out = [];
  let number = null;
  const rows = singles.split(/^\|-.*$/m).map((row) => {
    const found = row.match(/^!.*?#\s?(\d+)\s*$/m);
    if (found) number = Number(found[1]);
    return { row, number };
  });
  // The table is in box order, so a number that jumps out of a run of three is a typo.
  rows.forEach((r, i) => {
    const before = rows[i - 1]?.number, after = rows[i + 1]?.number;
    if (before && after === before + 2 && r.number !== before && r.number !== after) r.number = before + 1;
  });
  const read = (row, num) => {
    if (!/''[^'\n]*Dragon\s*Ball/i.test(row)) return;
    const text = row.replace(/\[\[File:[^\]]*\]\]/g, '');
    const heads = text.split(/^!/m).slice(1).map((h) => tidyName(h.split(/^\|/m)[0].replace(/^[^|\n]*span="?\d+"?\s*\|/, ''))).filter((h) => h && !/^#?\s?\d+$/.test(h));
    const name = heads[0];
    if (!name) return;
    const cells = text.split(/^\|/m).slice(1).map((c) => c.trim());
    const series = seriesOf(cells.at(-1)) ?? 'Dragon Ball';
    const years = text.match(/\b20[12]\d\b/g) ?? [];
    const notes = cells.at(-2) ?? '';
    const common = notes.split('\n').filter((l) => !l.startsWith('#')).join(' ');
    const lines = notes.split('\n').filter((l) => l.startsWith('#')).map((l) => l.slice(1).trim());
    const variants = lines.length ? lines : [''];
    variants.forEach((v, i) => {
      const finish = variantOf(lines.length ? v : common) ?? (lines.length ? null : finishOf(name));
      out.push({
        number: num, itemNo: null, name: name.replace(/\s*\((metallic|flocked)\)$/i, ''), series,
        line: num ? 'Pop' : 'Multi-pack', finish,
        exclusive: exclusiveOf(v) ?? exclusiveOf(common),
        year: Number(years[Math.min(i, years.length - 1)]) || null,
        preorder: null, images: [], url: null, wiki: true, onlyVersion: variants.length === 1,
      });
    });
  };
  rows.forEach((r) => read(r.row, r.number));
  packs.split(/^\|-.*$/m).forEach((row) => read(row, null));
  return out;
}
