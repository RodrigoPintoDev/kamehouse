import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, isNoise } from '../scripts/catalog/title.mjs';
import { finishOf, seriesOf } from '../scripts/catalog/traits.mjs';
import { parseProduct } from '../scripts/sources/shopify.mjs';
import { parseWiki } from '../scripts/sources/wiki.mjs';
import { parseFunkoPage } from '../scripts/sources/funko.mjs';
import { franchises } from '../scripts/catalog/franchises.mjs';
import { merge } from '../scripts/catalog/merge.mjs';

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
