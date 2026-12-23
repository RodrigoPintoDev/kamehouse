import assert from 'node:assert/strict';
import test from 'node:test';
import { firstState, gameNews, grouped, nextState, popNews, releaseNews, waitingFor } from '../js/notices/news.js';

const pop = (id, added) => ({ id, added, name: id, franchise: 'Dragon Ball', images: [] });
const game = (id, released) => ({ id, title: id, released, checked: 'x' });

test('a new Pop is news once', () => {
  const old = [pop('a', null), pop('b', '2026-12-20')];
  const state = firstState(old, [], '2026-12-22');
  assert.deepEqual(popNews(old, state), []);
  const now = [...old, pop('c', '2026-12-23')];
  assert.deepEqual(popNews(now, state).map((n) => n.pop), ['c']);
  const next = nextState(now, [], state, '2026-12-23');
  assert.deepEqual(popNews(now, next), []);
  assert.equal(popNews([...now, pop('d', '2026-12-23')], next).length, 1);
});

test('a game is news when it comes out and when its date changes', () => {
  const state = firstState([], [game('out', '2026-12-23'), game('moved', '2027-01-01'), game('dated', '2027'), game('same', '2027-03-03')], '2026-12-22');
  const games = [game('out', '2026-12-23'), game('moved', '2027-02-01'), game('dated', '2027-05-05'), game('same', '2027-03-03'), game('added', '2027-06-06')];
  assert.deepEqual(gameNews(games, state, '2026-12-23').map((n) => n.title), ['out is out', 'moved moved to a new date', 'dated has a release date']);
  assert.deepEqual(gameNews(games, nextState([], games, state, '2026-12-23'), '2026-12-24'), []);
});

test('many Pops make one phone notification', () => {
  const news = popNews(['a', 'b', 'c', 'd'].map((id) => pop(id, '2026-12-23')), { since: '2026-12-22', seen: [] });
  assert.deepEqual(grouped(news).map((n) => n.title), ['4 new Dragon Ball Pops']);
});

test('a wanted Pop is news when its pre-order ends', () => {
  const isWanted = (id) => id !== 'other';
  const before = ['a', 'b', 'other'].map((id) => ({ ...pop(id, null), preorder: true }));
  const state = nextState(before, [], firstState(before, [], '2026-12-22'), '2026-12-22', waitingFor(before, isWanted));
  const now = [{ ...before[0], preorder: false }, before[1], { ...before[2], preorder: false }];
  assert.deepEqual(releaseNews(now, isWanted, state, '2026-12-23').map((n) => n.pop), ['a']);
  assert.deepEqual(releaseNews(now, isWanted, nextState(now, [], state, '2026-12-23', waitingFor(now, isWanted)), '2026-12-24'), []);
  assert.deepEqual(releaseNews(now, isWanted, { ran: 'x' }, '2026-12-23'), []); // a state from before this existed
});
