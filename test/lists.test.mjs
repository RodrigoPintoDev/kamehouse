import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanGames } from '../js/games/games.js';
import { parseAnswer } from '../js/lib/answers.js';

test('reads an AI answer as lines, a table or a link', () => {
  const pairs = [['Celeste', 'tough'], ['Hades', 'fast']];
  assert.deepEqual(parseAnswer('Sure!\n1. **Celeste** | tough\n- Hades | fast'), pairs);
  assert.deepEqual(parseAnswer('| Title | Why |\n|---|---|\n| Celeste | tough |\n| Hades | fast |'), pairs);
  assert.deepEqual(parseAnswer('Save: https://x.app/#suggest-games=Celeste~tough|Hades~fast'), pairs);
  assert.deepEqual(parseAnswer('[Save](https://x.app/#suggest=Celeste~tough%7CHades~fast)'), pairs);
  assert.deepEqual(parseAnswer('![a|b](https://x/1.jpg)\n**Celeste** | tough\n![Hades cover](https://x/2.jpg) Hades | fast'), pairs);
  assert.deepEqual(parseAnswer('Nothing useful here'), []);
});

test('a backup cannot bring in broken or unsafe games', () => {
  const [game, ...rest] = cleanGames([
    { id: 'w1', title: 'Hades', status: 'nope', hours: -4, rating: 99, cover: 'javascript:alert(1)', url: 'http://x', genres: 'x' },
    { id: '"><img>', title: 'Bad' }, { id: 'w2' }, null,
  ]);
  assert.equal(rest.length, 0);
  assert.deepEqual([game.status, game.hours, game.rating, game.cover, game.url, game.genres], ['want', null, null, null, null, []]);
});
