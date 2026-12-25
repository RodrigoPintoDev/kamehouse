import { describesSame, isLoose, isSamePop, isSound, vintedOffers, titleWithNumber, chooseOffers } from '../server/market.mjs';
import { lowestOf } from '../js/pops/prices.js';
import { findNews, judge } from '../server/finds.mjs';
import { bundlesFor } from '../js/pops/bundles.js';
import { historyLine } from '../js/pops/price-history.js';
import { watchSales } from '../server/game-sales.mjs';
import { priceQuestion } from '../js/pops/price-question.js';
import { ecwidCards, matchOffers } from '../sources/offers.mjs';
import { watchPrices } from '../server/price-watch.mjs';
import { dealNews, premieres, saleNews, withNews } from '../js/notices/news.js';
import { dealsIn } from '../sources/deals.mjs';
import { arrangePhotos } from '../catalog/arrange.mjs';
import { applyPrices, priceOf } from '../catalog/prices.mjs';
import { shapeOf } from '../catalog/photo-shape.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, isNoise } from '../catalog/title.mjs';
import { finishOf, seriesOf, sizeOf } from '../catalog/traits.mjs';
import { parseProduct } from '../sources/shopify.mjs';
import { parseWiki } from '../sources/wiki.mjs';
import { parseFunkoPage } from '../sources/funko.mjs';
import { recordOf } from '../sources/listings.mjs';
import { createRecord } from '../catalog/record.mjs';
import { aliExpressOffers } from '../server/aliexpress.mjs';
import { franchiseFromName, franchiseOf, franchises } from '../catalog/franchises.mjs';
import { merge } from '../catalog/merge.mjs';

const wiki = `
|-
!#09
![[Goku]]
|[[File:Goku.jpg|center|150px]]
|2014
|Standard/Hot Topic
|''Dragon Ball Z''
|-
!#10
![[Vegeta]]
|[[File:A.jpg|150px]][[File:B.png|150px]][[File:C.png|150px]]
|2014
2015
2019
|
#Regular
#Metallic - 2015 SDCC
#Silver Chrome - FUNimation
|''Dragon Ball Z''
|-
!#11
![[Fred]]
|
|2014
|
|''The Flintstones''
|-
!#1631
!Gohan
|
|2024
|
|''Dragon Ball GT''
|-
!#1362
!Goten
|
|2024
|
|''Dragon Ball GT''
|-
!#1633
!Goku
|
|2024
|
|''Dragon Ball GT''
==Pop! Animation Multi-packs List==
|-
!2
!Goten and Trunks
|
|2018
|BoxLunch Exclusive
|''Dragon Ball Z''
`;
const shop = { host: 'x.test', seriesInTitle: true };
const listing = (title, extra = {}) => parseProduct({ title, handle: 'h', vendor: 'Funko', tags: [], images: [{ src: 'https://i/x.jpg?v=1' }], ...extra }, shop);

test('wiki: one entry per version, other franchises left out, number typo repaired', () => {
  const found = parseWiki(wiki);
  assert.deepEqual(found.map((p) => [p.number, p.name, p.finish]), [
    [9, 'Goku', null], [10, 'Vegeta', null], [10, 'Vegeta', 'Metallic'], [10, 'Vegeta', 'Silver chrome'],
    [1631, 'Gohan', null], [1632, 'Goten', null], [1633, 'Goku', null], [null, 'Goten and Trunks', null],
  ]);
  assert.equal(found[2].year, 2015);
});

test('merge keeps every version of a box number', () => {
  const { items } = merge([], parseWiki(wiki), '2026-01-01');
  assert.equal(items.filter((i) => i.number === 10).length, 3);
});

test('merge is stable, never drops entries and keeps ids', () => {
  const first = merge([], parseWiki(wiki), '2026-01-01').items;
  assert.deepEqual(merge(first, parseWiki(wiki), '2026-01-02').items, first);
  assert.deepEqual(merge(first, [], '2026-01-02').items, first);
});

test('a new release from a shop is added once and dated, then adopted by the wiki', () => {
  const base = merge([], parseWiki(wiki), '2026-01-01').items;
  const fresh = [listing('Dragon Ball Z Pop! Vinyl Figure Gohan [3000]'), listing('Dragon Ball Z Pop! Vinyl Figure Gohan (GITD) (Chase) [3000]')];
  const { items } = merge(base, fresh, '2026-02-01');
  const added = items.filter((i) => i.number === 3000);
  assert.deepEqual(added.map((i) => [i.id, i.added]), [['pop-3000-chase', '2026-02-01'], ['pop-3000-standard', '2026-02-01']]);
  assert.equal(merge(items, fresh, '2026-02-02').items.length, items.length);
});

test('titles', () => {
  assert.equal(cleanName('Dragon Ball Z Pop! Vinyl Figure Super Saiyan 2 Vegeta (Glow In The Dark) (Chase) [709]'), 'Super Saiyan 2 Vegeta');
  assert.equal(cleanName('Funko Pop! Kale Dragon Ball Super 1282 Vinyl Figure in PopShield Protector'), 'Kale');
  assert.equal(finishOf('Orange Piccolo #1707 (Non-Chase)'), null);
  assert.equal(seriesOf('Dragon Ball Z: Super Broly', franchises[0]), 'Super');
  assert.ok(isNoise('Funko Proto - Pan [Dragon Ball GT] Prototype'));
  assert.ok(isNoise('Dragon Ball GT (Wave 2) Bundle'));
  assert.ok(!isNoise('Funko Pop! Kale Dragon Ball Super 1282 Vinyl Figure in PopShield Protector'));
});

test('a listing without a description is still read', () => {
  assert.equal(listing('Funko Pop! Dragon Ball Super - Galick Gun #712 (CHASE)', { body_html: null }).number, 712);
});

test('wiki photos follow the order of the versions', () => {
  const vegeta = parseWiki(wiki).filter((p) => p.number === 10);
  assert.deepEqual(vegeta.map((p) => p.images[0]), ['File:A.jpg', 'File:B.png', 'File:C.png']);
});

test('One Piece and Naruto are kept apart from Dragon Ball', () => {
  const luffy = listing('Funko Pop! Animation: One Piece - Luffy (Gear Five) #1607');
  const kakashi = listing('Funko Pop! Naruto Shippuden: Kakashi (GITD) #822');
  assert.deepEqual([luffy.franchise, luffy.name, luffy.number], ['One Piece', 'Luffy (Gear Five)', 1607]);
  assert.deepEqual([kakashi.franchise, kakashi.series, kakashi.name, kakashi.finish], ['Naruto', 'Shippuden', 'Kakashi', 'Glow']);
  assert.equal(listing('Naruto (Baryon Mode)', { tags: ['Naruto', 'Funko'] }).name, 'Naruto (Baryon Mode)');
});

test('rides have their own box numbers, and a number owned by another franchise is a typo', () => {
  const base = merge([], parseWiki(wiki), '2026-01-01').items;
  const { items, ignored } = merge(base, [
    listing('One Piece Pop! Rides Figure Vivi & Karoo [10]'),
    listing('Funko Pop! One Piece: Reiju #10'),
  ], '2026-02-01');
  assert.deepEqual(items.filter((i) => i.franchise === 'One Piece').map((i) => i.id), ['ride-10-standard']);
  assert.equal(ignored.length, 1);
});

test('a finish only a shop mentions is kept', () => {
  const base = merge([], parseWiki(wiki), '2026-01-01').items;
  const glow = merge(base, [listing('Dragon Ball Z Pop! Goku (GITD) [9]')], '2026-02-01').items.filter((i) => i.number === 9);
  assert.deepEqual(glow.map((i) => [i.id, i.finish]), [['pop-9-standard', 'Glow']]);
  const extra = merge(base, [listing('Dragon Ball Z Pop! Vegeta (Flocked) [10]')], '2026-02-01').items.filter((i) => i.number === 10);
  assert.equal(extra.length, 4);
});

test('funko.com: single figures only', () => {
  const item = (name) => ({ item: { '@type': 'Product', name, sku: 1, '@id': 'https://funko.com/x' } });
  const html = `<script type="application/ld+json">${JSON.stringify({ '@type': 'ItemList', itemListElement: [item('Pop! Naruto Bundle'), item('Pop! Sasuke Uchiha')] })}</script>`;
  assert.deepEqual(parseFunkoPage(html, franchises.at(-1)).map((p) => p.name), ['Sasuke Uchiha']);
});

test('wiki: rides, live action and towns are read with their own box numbers', () => {
  const table = "|-\n!46\n!Master Roshi at Kame House\n|[[File:46.png|center|thumb]]\n|2025\n|\n|''Dragon Ball''\n";
  const [town] = merge([], parseWiki(table, 'Pop Town'), '2026-01-01').items;
  assert.deepEqual([town.id, town.name, town.images[0]], ['town-46-standard', 'Master Roshi at Kame House', 'File:46.png']);
});

test('custom and unofficial figures are never listed', () => {
  for (const title of ['Custom Funko Pop! One Piece - Luffy #99', 'Naruto Kakashi Pop! (Unofficial Replica)', 'Funko Proto - Goku [Dragon Ball Z] Prototype']) assert.equal(listing(title), null);
  assert.equal(finishOf('Bitty Pops 4-Pack (Chance of Chase)'), null);
});

test('funko.com entries join the numbered Pop they describe', () => {
  const base = merge([], parseWiki("|-\n!#2572\n!Demonio Fleur (Nico Robin)\n|\n|2026\n|\n|''One Piece''\n"), '2026-01-01').items;
  const fresh = { ...base[0], number: null, itemNo: '1', name: 'Demonio Fleur', from: 'funko', images: ['https://funko.com/a.png'] };
  assert.equal(merge(base, [fresh], '2026-02-01').items.length, 1);
});

test('any franchise can be read from its name alone', () => {
  const solo = franchiseFromName('Solo Leveling');
  const table = "|-\n!#1980\n!Sung Jinwoo\n|[[File:S.png]]\n|2025\n|\n#Original\n#GITD - Chase\n|''Solo Leveling''\n";
  const { items } = merge([], parseWiki(table, 'Pop', [solo]), '2026-01-01', `${solo.slug}-`);
  assert.deepEqual(items.map((i) => i.id).sort(), ['solo-leveling-pop-1980-chase', 'solo-leveling-pop-1980-standard']);
  assert.ok(franchiseFromName('Pokemon').match.test('Pokémon') && franchiseFromName('Pokémon').match.test('Pokemon'));
  const elden = franchiseFromName('Elden Ring');
  const record = recordOf({ title: 'Funko Pop Premium Starscourge Radahn 1386 Elden Ring', preorder: true, url: 'https://x' }, elden);
  assert.deepEqual([record.name, record.number, record.preorder], ['Starscourge Radahn', 1386, true]);
  assert.equal(recordOf({ title: 'Youtooz Ranni 3 Elden Ring', url: 'https://x' }, elden), null);
  // Funko names it first, then a shop knows the number.
  const named = createRecord({ franchise: 'Elden Ring', name: 'Starscourge Radahn', line: 'Pop Games', from: 'funko' });
  assert.deepEqual(merge([], [named, record], '2026-12-25').items.map((i) => i.number), [1386]);
  assert.ok(!franchiseFromName('Bleach').match.test('Unbleached'));
  assert.ok(franchiseFromName('Spider-Man').match.test('Marvel Spider Man 2'));
});

test('different figures under one box number stay separate, and doubles are not made', () => {
  const table = "|-\n! rowspan=\"2\" |#1023\n!Sasuke (Rinnegan)\n|\n|2021\n|\n# Normal\n# Chase - GITD\n|''Naruto: Shippuden''\n|-\n!Asuma\n|\n|2021\n|\n|''Naruto: Shippuden''\n";
  const once = merge([], parseWiki(table), '2026-01-01').items;
  assert.deepEqual(once.map((i) => [i.name, i.finish, i.chaseFinish]), [['Sasuke (Rinnegan)', 'Chase', 'Glow'], ['Sasuke (Rinnegan)', null, null], ['Asuma', null, null]]);
  assert.deepEqual(merge(once, parseWiki(table), '2026-01-02').items, once);
  const unnumbered = listing('Naruto Shippuden: Asuma (Chase)');
  assert.equal(merge(once, [unnumbered], '2026-01-02').items.length, 3);
  assert.equal(merge(once, [unnumbered], '2026-01-02').items.filter((i) => i.finish === 'Chase').length, 1);
});

test('a shop that mixes up two box numbers does not swap their photos', () => {
  const row = (n, name) => `|-\n!#${n}\n!${name}\n|\n|2024\n|\n|''One Piece''\n`;
  const saved = merge([], parseWiki(row(1771, 'Nami (Crying)') + row(1772, 'Monkey D. Luffy with Meat')), '2026-01-01').items;
  const wrong = { ...saved[0], number: 1772, name: 'Nami', from: undefined, images: ['https://shop.com/nami.jpg'] };
  const { items } = merge(saved, [wrong], '2026-01-02');
  assert.deepEqual(items.map((i) => i.images.length), [1, 0]);
});

test('sizes are told apart from names', () => {
  assert.equal(sizeOf('Pop! Super: Naruto (Baryon Mode)'), 'Super sized');
  assert.equal(sizeOf('Super Saiyan Goku'), null);
  assert.equal(sizeOf('Shenron 10"'), 'Jumbo');
});

test('the card shows a figure on its own, and a glowing Pop also its glow', () => {
  const [item] = arrangePhotos([{ id: 'a', number: 1, franchise: 'X', finish: 'Glow', images: ['box', 'both', 'figure'] }], {
    box: { kind: 'box' }, both: { kind: 'both', crop: [0, 0, 0, 50], glow: [0, 0, 0, 50] }, figure: { kind: 'figure' },
  });
  assert.deepEqual([item.images[0], item.crop, item.glow], ['figure', null, { src: 'both', crop: [0, 0, 0, 50] }]);
});

test('a figure next to its box is found in the pixels', () => {
  const w = 100, h = 60, pixels = new Uint8Array(w * h * 3).fill(255);
  const paint = (x, y) => pixels.fill(90, (y * w + x) * 3, (y * w + x) * 3 + 3).fill(200, (y * w + x) * 3, (y * w + x) * 3 + 1);
  for (let y = 5; y < 55; y++) for (let x = 5; x < 43; x++) paint(x, y);
  for (let y = -20; y <= 20; y++) for (let x = -14; x <= 14; x++) if ((x / 14) ** 2 + (y / 20) ** 2 <= 1) paint(75 + x, 30 + y);
  const { kind, crop } = shapeOf(pixels, w, h);
  assert.equal(kind, 'both');
  assert.ok(crop[3] > 50, 'the box on the left is cut off');
});

test('a listing without a box number does not change the photo of an older Pop with that name', () => {
  const saved = [{ id: 'pop-707-standard', franchise: 'Dragon Ball', number: 707, name: 'Bulma', series: 'Dragon Ball', line: 'Pop', finish: null, year: 2019, images: ['right'], url: null }];
  const shop = { franchise: 'Dragon Ball', number: null, name: 'Bulma', series: 'Dragon Ball', line: 'Pop', finish: null, images: ['wrong'], from: 'shop' };
  assert.deepEqual(merge(saved, [shop], '2026-12-23').items.map((i) => i.images), [['right']]);
  const premium = { ...shop, itemNo: '96703', from: 'funko', premium: true };
  assert.equal(merge(saved, [premium], '2026-12-23').items.length, 2);
});

test('prices are the middle of what shops ask today, in euros', () => {
  const [a, b, c] = [{ price: 20 }, { price: 20 }, {}], usd = (amount) => ({ amount, currency: 'USD' });
  applyPrices([a, b, c], [[a, usd(10)], [a, usd(30)], [a, usd(400)], [b, usd(21)], [c, { amount: 5, currency: 'XYZ' }]], { USD: 1 });
  assert.deepEqual([a.price, b.price, c.price], [30, 20, undefined]);
});

test('bundles, signed and sold out listings have no price', () => {
  const at = (title, available = true) => priceOf({ title, variants: [{ price: '12.50', available }] }, 'USD');
  assert.deepEqual(at('Goku #9'), { amount: 12.5, currency: 'USD' });
  for (const title of ['Goku (Chance at Chase)', 'Goku Bundle of 3', 'Goku signed by the actor', 'Goku 2-Pack']) assert.equal(at(title), null);
  assert.equal(at('Goku #9', false), null);
});

test('only offers on second-hand sites are picked from a feed', () => {
  const item = (title, link = 'https://a.pt/x') => `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>Wed, 23 Dec 2026 10:00:00 +0000</pubDate></item>`;
  const titles = (...list) => dealsIn(list.join('')).map((d) => d.title);
  assert.deepEqual(titles(item('Vinted com portes grátis até 1 de janeiro'), item('Wallapop dá -100% nos envios'), item('Novo esquema de burla na Vinted'), item('Portes grátis na FNAC'), item('Vinted portes', 'javascript:x')), ['Vinted com portes grátis até 1 de janeiro', 'Wallapop dá -100% nos envios']);
});

test('the history drops old episode notices and keeps other news', () => {
  const ids = withNews([{ id: 'ep:1:4' }, { id: 'pop:a' }], [{ id: 'start:1' }, { id: 'pop:a' }]).map((n) => n.id);
  assert.deepEqual(ids, ['start:1', 'pop:a']);
  assert.deepEqual(dealNews([{ id: 'deal:a', at: '2026-12-24' }, { id: 'deal:b', at: '2026-12-24' }, { id: 'deal:c', at: '2026-12-01' }], ['deal:a'], '2026-12-23').map((d) => d.id), ['deal:b']);
});

test('only films and first episodes on the list are announced', () => {
  const entry = (id, status, date, format = 'TV') => { const [year, month, day] = date; return { status, media: { id, format, title: { userPreferred: `A${id}` }, coverImage: {}, startDate: { year, month, day } } }; };
  const found = premieres([entry(1, 'PLANNING', [2026, 12, 20]), entry(2, 'CURRENT', [2026, 12, 24], 'MOVIE'), entry(3, 'PLANNING', [2027, 1, 5]), entry(4, 'CURRENT', [2026, 7, 1]), entry(5, 'COMPLETED', [2026, 12, 20]), entry(6, 'PLANNING', [2026, 12, null])], '2026-12-24');
  assert.deepEqual(found.map((n) => [n.id, n.text]), [['start:1', 'First episode'], ['start:2', 'Film']]);
});

test('packs that do not name their Pops, and the stricter limit', () => {
  const pop = (id, name, number, franchise) => ({ id, name, number, franchise, line: 'Pop', finish: null, images: [] });
  const pops = [pop('g', 'Gaara', 728, 'Naruto'), pop('z', 'Zoro', 923, 'One Piece'), pop('t', 'Tsunade', 730, 'Naruto')];
  const marks = { have: new Set(), want: new Set(['t']), usual: { g: 12, z: 12, t: 12 } };
  const look = (title, total, about = '', more = {}, franchise = 'Naruto') => judge({ title, total, about, site: 'OLX', url: 'https://x' }, pops, { ...marks, ...more }, franchise);
  const [many] = look('Lote 10 Funkos Naruto', 45);
  assert.deepEqual([many.count, many.pops.length], [10, 0]);
  assert.match(findNews({ site: 'OLX', url: 'https://x' }, many, marks.usual, '2026-12-24').title, /^Pack of 10 Naruto Pops for €45\.00$/);
  for (const [title, total, about] of [['Lote 10 Funkos Naruto', 90], ['Lote 10 Funkos Naruto', 10], ['Lote 10 Funkos Marvel', 40], ['Lote 10 Funkos Naruto', 40, 'porta-chaves'], ['Lote 10 Funkos Naruto', 40, 'preço de cada'], ['Nb6 funko pop Naruto 2476', 18]]) assert.deepEqual(look(title, total, about), [], title);
  assert.deepEqual(look('Lote 10 Funkos Naruto', 45, '', { strict: true }), []);
  assert.deepEqual(look('Pack funkos anime', 12, 'Gaara 728 e Zoro 923', {}, '')[0].pops.map((p) => p.id), ['g', 'z']);
  assert.deepEqual([look('Funko Naruto Gaara 728', 5).length, look('Funko Naruto Gaara 728', 5, '', { strict: true }).length], [1, 0]);
  assert.deepEqual([look('Pack Funko Naruto', 20, 'Tsunade 730 e Gaara 728').length, look('Pack Funko Naruto', 20, 'Tsunade 730 e Gaara 728', { strict: true }).length], [1, 0]);
});

test('AliExpress offers say where they come from and whether they claim to be official', () => {
  const item = (productId, from, displayTitle, ...sources) => ({ trace: { pdpParams: { pdp_cdi: encodeURIComponent(JSON.stringify({ shipFrom: from })) } }, productId, title: { displayTitle }, prices: { salePrice: { minPrice: 14.49, currencyCode: 'EUR' } }, sellingPoints: sources.map((source) => ({ source })) });
  const html = `x"itemList":{"content":${JSON.stringify([item('1', 'ES', 'Funko pop! Gaara [728] "official" merchandise', 'Free_Shipping_atm'), item('2', 'CN', 'Funko pop Gaara 728'), item('3', 'CN', 'Funko pop Gaara 728 genuine')])}},"more":1`;
  assert.deepEqual(aliExpressOffers(html).map((o) => [o.url.at(-6), o.shipping, o.far, o.unsure]), [['1', 0, undefined, undefined], ['2', undefined, true, true], ['3', undefined, true, undefined]]);
  assert.deepEqual(lowestOf([{ total: 5, unsure: true }, { total: 9 }]).price, 9);
  assert.equal(lowestOf([{ total: 5, unsure: true }]), undefined);
  assert.deepEqual(aliExpressOffers('<html>'), []);
});

test('games have their own box numbers, and Skyrim is part of Elder Scrolls', () => {
  assert.equal(franchiseOf('The Elder Scrolls V: Skyrim').name, 'Elder Scrolls');
  assert.equal(cleanName('Funko Pop! Games: Skyrim - Dovahkiin #57'), 'Dovahkiin');
  assert.equal(cleanName('Funko Pop! Elden Ring #1383 Ranni the Witch'), 'Ranni the Witch');
  assert.ok(isSamePop('Funko Pop Skyrim 57', { name: 'Dovahkiin', number: 57, franchise: 'Elder Scrolls', finish: null }));
  const goku = createRecord({ franchise: 'Dragon Ball', number: 57, name: 'Goku' }), hero = createRecord({ franchise: 'Elder Scrolls', number: 57, name: 'Dovahkiin', line: 'Pop Games' });
  assert.equal(merge([], [goku, hero], '2026-12-24').items.length, 2);
  // Funko knows best what is still a pre-order, and the same number in another collection says nothing.
  const listed = [{ ...hero, from: 'funko', preorder: true }, { ...hero, preorder: false }, { ...goku, preorder: false }];
  assert.deepEqual(merge([], listed, '2026-12-24').items.map((i) => [i.name, i.preorder]).sort(), [['Dovahkiin', true], ['Goku', false]]);
});

test('a listing counts only when it is this Pop, complete and alone', () => {
  const beerus = { name: 'Beerus (Eating Noodles)', number: 1110, finish: null };
  for (const title of ['Funko Beerus (Eating Noodles) 1110', 'beerus #1110 dbs', 'Funko pop Beerus eating noodles']) assert.ok(isSamePop(title, beerus), title);
  for (const title of ['Caja Funko Pop Dragon Ball Beerus 1110', 'Beerus 1110 réplica', 'Beerus 1110 sem caixa, partido', 'Lote funko beerus 1110', 'Beerus 120', 'Funko Beerus', 'Goku 1110', 'Beerus 1110 chase', 'Beerus 1110 empty box']) assert.ok(!isSamePop(title, beerus), title);
  const luffy = { name: 'Monkey D. Luffy (Elbaph)', franchise: 'One Piece', number: 2569, finish: 'Chase' }, plain = { ...luffy, finish: null };
  for (const title of ['Luffy 2569 non chase', 'Luffy 2569 (No Chase)', 'Luffy 2569 no es chase', 'Luffy 2569 não é chase', 'Luffy 2569 non-chase', 'Luffy 2569 possible chase']) assert.ok(!isSamePop(title, luffy) && isSamePop(title, plain), title);
  assert.ok(isSamePop('Funko 2569 one piece CHASE', luffy) && !isSamePop('Luffy 2569 common + chase', luffy) && !isSamePop('Luffy 2569 Marvel 1631', plain));
  assert.ok(isSamePop('Beerus 1110 sem caixa', beerus) && isLoose('Beerus 1110 sem caixa') && !isLoose('Beerus na caixa'));
  assert.ok(isSound('Caixa com pequeno defeito') && isSound('Sem defeitos, 100% original') && !isSound('Figura quebrada') && !isSound('Não é original'));
  assert.ok(describesSame('Vendo sin caja, buen estado', plain));
  assert.ok(!describesSame('Es la normal, no la chase', luffy) && !describesSame('Vendo solo la caja', plain) && describesSame('Edición Chase. Incluye caja original', luffy) && describesSame('Caixa com pequeno dano', plain));
  const metallic = { name: 'Vegeta', number: 10, finish: 'Metallic' };
  assert.ok(!isSamePop('Funko Vegeta 10', metallic) && isSamePop('Funko Vegeta 10 metallic', metallic) && isSamePop('Funko Vegeta 10', { ...metallic, onlyVersion: true }));
  assert.ok(!isSamePop('Vegeta 10 Metallic', { ...metallic, finish: null }));
  assert.ok(isSamePop('Goku 1110 Chase', { name: 'Goku', number: 1110, finish: 'Chase' }));
});

test('Vinted prices are read with buyer protection', () => {
  const html = '<a href="/items/12-funko-goku?referrer=catalog" class="x"><span>a</span><div class="y" title="Funko Goku, 9, marca: Funko Pop, estado: Bom, 10,00 €, 11,20 €" aria-hidden="true">';
  assert.deepEqual(vintedOffers(html), [{ site: 'Vinted', title: 'Funko Goku, 9', total: 11.2, url: 'https://www.vinted.pt/items/12-funko-goku' }]);
});

test('a wanted Pop is announced when it gets clearly cheaper', async () => {
  const pops = ['a', 'b', 'c'].map((id) => ({ id, name: id })), prices = { a: { price: 20, at: '1' }, b: { price: 20, at: '2' } };
  const cost = { a: 15, b: 19, c: 5 };
  const { news, prices: next } = await watchPrices(pops, prices, '3', 10_000, async (p) => [{ total: cost[p.id], site: 'Vinted', url: 'https://x' }]);
  assert.deepEqual(news.map((n) => n.title), ['a for €15.00']);
  assert.deepEqual(next.c, { price: 5, loose: false, boxed: null, at: '3', past: [['3', 5]] });
  assert.deepEqual(next.a.past, [['1', 20], ['3', 15]]);
  assert.deepEqual((await watchPrices([{ id: 'a', name: 'a' }], { a: { price: 90, at: '1' } }, '3', 10_000, async () => [{ total: 60, site: 'Vinted', url: 'https://x' }])).news, []);
});

test('shop listings go with the right version of a Pop', () => {
  const pops = [{ id: 'a', name: 'Super Vegeta', franchise: 'Dragon Ball', line: 'Pop', number: 2646, finish: null }, { id: 'b', name: 'Super Vegeta', franchise: 'Dragon Ball', line: 'Pop', number: 2646, finish: 'Chase' }];
  const listing = (title) => ({ site: 'S', shipping: 4.5, title, price: 20, url: `https://s/${title}` });
  const offers = matchOffers([listing('Funko Pop Super Vegeta 2646 SE Dragon Ball'), listing('Funko Pop Super Vegeta 2646 Chase'), listing('funko pop 2646 super vegeta opcion chase 16 leer descripcion'), listing('Funko Pop! Super Vegeta 2646 (SE) (chase aleatorio)'), listing('Funko Pop Batman 2646'), listing('Funko Pop Super Vegeta')], pops);
  assert.deepEqual([offers.a.length, offers.b.length, Object.keys(offers).length], [3, 1, 2]);
});

test('manga volumes and ads for many Pops are not one Pop', () => {
  const chopper = { name: 'Tony Tony Chopper', franchise: 'One Piece', number: 99, finish: null };
  const matches = (title, about) => isSamePop(titleWithNumber({ title, about }, chopper), chopper);
  assert.equal(matches('One piece 99'), false);
  assert.equal(matches('Funko Pop One Piece', 'Chopper 99, Luffy 98'), false);
  assert.equal(matches('Funko One Piece 99'), true);
  assert.equal(matches('Funko Chopper', 'Caixa 99, como nova'), true);
});

test('the best shop price is always among the offers', () => {
  const used = [10, 11, 12].map((total) => ({ total, url: `u${total}` })), shops = [{ total: 15, shipping: 9, url: 'a' }, { total: 16, shipping: 4.5, url: 'b' }];
  assert.deepEqual(chooseOffers(used, shops, 3).map((o) => o.total), [10, 11, 16]);
  assert.deepEqual(chooseOffers(used, [], 3), used);
  assert.deepEqual(chooseOffers(used.slice(0, 1), shops, 1), used.slice(0, 1));
});

test('the cheapest with a box is shown next to those without', async () => {
  const good = [3, 4, 5, 6, 20].map((total) => ({ total, url: `u${total}`, site: 'Vinted', loose: total < 20 || undefined }));
  assert.deepEqual(chooseOffers(good, [], 3).map((o) => o.total), [3, 4, 20]);
  assert.deepEqual(lowestOf(good), { price: 3, loose: true, boxed: 20 });
  const look = (known) => watchPrices([{ id: 'a', name: 'a' }], { a: known }, '3', 10_000, async () => good);
  assert.deepEqual((await look({ price: 25, at: '1' })).news, []);
  assert.match((await look({ price: 25, at: '1', loose: false })).news[0].text, /No box, with box from €20\.00/);
});

test('the question for ChatGPT names the version and the price to beat', () => {
  const pop = { name: 'Lunch', number: 1998, franchise: 'Dragon Ball', line: 'Pop', finish: 'Chase' };
  const text = priceQuestion(pop, [{ total: 20, shipping: 4.5, site: 'Grail Empire', url: 'https://g/x' }]);
  assert.match(text, /Lunch #1998, Dragon Ball\./);
  assert.match(text, /must be the Chase/);
  assert.match(text, /€24\.50 at Grail Empire, shipping included/);
  assert.match(priceQuestion({ ...pop, finish: null }), /ordinary version/);
});

test('Yumbipop cards give the name and price of what can be bought', () => {
  const card = (title, button) => `<div class="grid-product grid-product--id-1"><a href="https://yumbipop.com/products/x" class="grid-product__image"></a><div class="grid-product__title-inner">${title}</div><s>€32.85</s><div class="grid-product__price-value ec-price-item"><!--[--><!--[-->€15.85<!--]--></div>${button}</div>`;
  const buy = '<span class="form-control__button-text"><!--[--> Añadir a la cesta</span>';
  assert.deepEqual(ecwidCards(card('Funko Pop! Jiraiya 2565 - Naruto RESERVA', buy)), [{ title: 'Funko Pop! Jiraiya 2565 - Naruto RESERVA', price: 15.85, preorder: true, url: 'https://yumbipop.com/products/x' }]);
  assert.deepEqual(ecwidCards(card('Funko Pop! Jiraiya 2565 - Naruto', 'Agotado')), []);
  assert.equal(isSamePop('Funko Pop! Super Vegeta 2646 (SE) (opción aleatoria de chase) - Dragon Ball Z', { name: 'Super Vegeta', number: 2646, finish: 'Chase' }), false);
});

test('Pops are ordered together only where that is cheaper', () => {
  const at = (site, total, shipping, more) => ({ site, total, shipping, ...more });
  const offers = { a: [at('G', 15, 5), at('Y', 14, 7)], b: [at('G', 15, 5)], c: [at('G', 40, 5), at('Y', 10, 7)], d: [at('G', 60, 5)], e: [at('G', 10, 5, { preorder: true })] };
  assert.deepEqual(bundlesFor(['a', 'b', 'c', 'd', 'e'], offers).map((b) => [b.site, b.rows.map((r) => r.id).join(''), b.total, b.saved]), [['G', 'abd', 95, 10], ['Y', 'ac', 31, 6]]);
  const free = { a: [at('G', 40, 5, { freeFrom: 75 })], b: [at('G', 40, 5, { freeFrom: 75 })] };
  assert.equal(bundlesFor(['a', 'b'], free)[0].total, 80);
  assert.deepEqual(bundlesFor(['a'], free), []);
});

test('the price line needs a change, and says the lowest and highest', () => {
  assert.equal(historyLine([['2026-12-01', 10]]), '');
  assert.match(historyLine([['2026-12-01', 10], ['2026-12-10', 8]], '2026-12-20'), /Lowest €8\.00, highest €10\.00 since 1 Dec/);
});

test('a game sale is told once', async () => {
  const games = [{ id: 'w1', title: 'Hades', sale: true }], sale = { store: 'Steam', price: 6.12, before: 24.5, url: 'https://s' };
  const first = await watchSales(games, {}, '1', async () => sale);
  assert.equal(saleNews(games, first.fresh)[0].title, 'Hades for €6.12');
  assert.deepEqual((await watchSales(games, first.sales, '2', async () => ({ ...sale }))).fresh, {});
  assert.deepEqual((await watchSales(games, first.sales, '2', async () => ({ ...sale, price: 24.5 }))).sales, {});
  assert.deepEqual((await watchSales(games, first.sales, '2', async () => { throw new Error('busy'); })).sales, first.sales);
});

test('packs with one wanted Pop and very cheap Pops are found', () => {
  const pop = (id, name, number, more) => ({ id, name, number, franchise: 'Naruto', line: 'Pop', finish: null, images: [], ...more });
  const pops = [pop('t', 'Tsunade', 730), pop('g', 'Gaara', 728), pop('i', 'Itachi', 578), pop('ic', 'Itachi', 578, { finish: 'Chase' })];
  const marks = { have: new Set(['i']), want: new Set(['t']), usual: { t: 15, g: 12, i: 12, ic: 40 } };
  const look = (title, total, about = '') => judge({ title, total, about, site: 'OLX', url: 'https://x' }, pops, marks).map((f) => [f.pops.map((p) => p.id).join(), f.total, f.wanted?.length ?? 0]);
  assert.deepEqual(look('Pack Funko Naruto', 14, 'Tsunade 730 e Gaara 728'), [['t,g', 14, 1]]);
  assert.deepEqual(look('Pack Funko Naruto', 30, 'Tsunade 730 e Gaara 728'), []);
  assert.deepEqual(look('Pack Funko Naruto', 14, 'Tsunade 730 e Gaara 728, preço de cada'), []);
  assert.deepEqual(look('Pack Funko Naruto', 14, 'Tsunade 730 vendido\nGaara 728'), []);
  assert.deepEqual(look('Funko Pops Naruto', 6, 'TSUNADE 730 - 15€ GAARA 728 - 6€ Itachi 578 - 3€'), [['g', 6, 0]]);
  assert.deepEqual(look('Funko Pop Gaara 728 Naruto', 5), [['g', 5, 0]]);
  assert.deepEqual([look('Funko Pop Gaara 728 Naruto', 9), look('Funko Pop Gaara 728 Naruto', 1), look('Funko Pop Itachi 578 Naruto', 4), look('Kinder Joy Gaara 728', 4)], [[], [], [], []]);
  assert.match(findNews({ site: 'OLX', url: 'https://x' }, { pops: pops.slice(0, 2), total: 14, wanted: [pops[0]] }, marks.usual, '2026-12-24').text, /€27\.00 in shops\. Shipping not included\. 1 of 2 wanted: Tsunade #730, Gaara #728/);
  assert.deepEqual(look('Pack Funko Naruto', 14, 'Tsunade\nGaara'), [['t,g', 14, 1]]);
  assert.deepEqual(look('Funko Pops Naruto', 6, '15€ - Tsunade 730\n5€ - Gaara 728\n(Vendido) - Itachi Chase 578'), [['g', 5, 0]]);
  assert.ok(!isSamePop('Vegeta 10 Non-Metallic', { name: 'Vegeta', number: 10, finish: 'Metallic' }));
});
