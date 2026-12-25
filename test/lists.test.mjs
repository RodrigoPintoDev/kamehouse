import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanGames } from '../js/games/games.js';
import { parseAnswer } from '../js/lib/answers.js';
import { firstQuestion, fitLists, moreQuestion } from '../js/lib/question.js';
import { sections } from '../js/lists/taste.js';

test('reads an AI answer as lines, a table or a link', () => {
  const pairs = [['Celeste', 'tough'], ['Hades', 'fast']];
  assert.deepEqual(parseAnswer('Sure!\n1. **Celeste** | tough\n- Hades | fast'), pairs);
  assert.deepEqual(parseAnswer('| Title | Why |\n|---|---|\n| Celeste | tough |\n| Hades | fast |'), pairs);
  assert.deepEqual(parseAnswer('Save: https://x.app/#suggest-games=Celeste~tough|Hades~fast'), pairs);
  assert.deepEqual(parseAnswer('[Save](https://x.app/#suggest=Celeste~tough%7CHades~fast)'), pairs);
  assert.deepEqual(parseAnswer('![a|b](https://x/1.jpg)\n**Celeste** | tough\n![Hades cover](https://x/2.jpg) Hades | fast'), pairs);
  assert.deepEqual(parseAnswer('Nothing useful here'), []);
});

test('a whole chat can be pasted, and the example link is not an answer', () => {
  assert.deepEqual(parseAnswer('https://x/#suggest=Title~reason|Title~reason\nhttps://x/#suggest=Celeste~a\nmore\nhttps://x/#suggest=Hades~b').map(([t]) => t), ['Celeste', 'Hades']);
});

test('the question says what each part of the list means', () => {
  const entry = (title, status, score = 0, progress = 0, episodes = 12) => ({ status, score, progress, media: { title: { userPreferred: title, english: title }, episodes, genres: ['Action'] } });
  const data = { user: { favourites: { anime: { nodes: [{ title: { userPreferred: 'Bleach' } }] } } }, anime: [entry('Naruto', 'COMPLETED'), entry('Naruto: Shippuden', 'COMPLETED'), entry('Haikyu Season 2', 'COMPLETED'), entry('Bleach', 'CURRENT'), entry('Gintama', 'COMPLETED', 9), entry('Platinum End', 'DROPPED', 0, 3, 24), entry('Berserk', 'COMPLETED', 3), entry('Monster', 'PLANNING'), entry('Trigun', 'PAUSED')] };
  const by = Object.fromEntries(sections(data).map(([heading, titles]) => [heading.split(/[ ,]/)[0], titles]));
  assert.deepEqual(by, { Loved: ['Bleach', 'Gintama'], Dropped: ['Platinum End (stopped at episode 3 of 24)'], Finished: ['Berserk'], Paused: ['Trigun'], Already: ['Monster'], Completed: ['Naruto', 'Haikyu'] });
  const { text, whole } = fitLists(sections(data), 400);
  assert.ok(!whole && encodeURIComponent(text).length <= 400 && /Loved/.test(text));
  assert.ok(fitLists(sections(data)).whole);
  const about = { noun: 'anime', alsoNot: '', link: '#suggest=' };
  assert.match(firstQuestion(about, { wish: 'short', told: ['Akira'], lists: text, note: '', origin: 'https://x' }), /when I ask for more[\s\S]*Suggested before, so not again: Akira[\s\S]*MY LISTS/);
  assert.match(moreQuestion(about, { wish: '', told: ['Akira'], warnings: 'I dropped these: X.', origin: 'https://x' }), /6 more anime[\s\S]*I dropped these: X[\s\S]*Akira[\s\S]*Title \| short reason/);
});

test('a backup cannot bring in broken or unsafe games', () => {
  const [game, ...rest] = cleanGames([
    { id: 'w1', title: 'Hades', status: 'nope', hours: -4, rating: 99, cover: 'javascript:alert(1)', url: 'http://x', genres: 'x' },
    { id: '"><img>', title: 'Bad' }, { id: 'w2' }, null,
  ]);
  assert.equal(rest.length, 0);
  assert.deepEqual([game.status, game.hours, game.rating, game.cover, game.url, game.genres], ['want', null, null, null, null, []]);
});
