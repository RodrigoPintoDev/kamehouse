import assert from 'node:assert/strict';
import test from 'node:test';
import { searchConsoles } from '../server/consoles.mjs';

test('older console games are found, also with a typo or the other kind of number', () => {
  for (const text of ['budokai tenkaichi 3', 'budokai tenkichi 3']) {
    const [game] = searchConsoles(text);
    assert.equal(game.title, 'Dragon Ball Z: Budokai Tenkaichi 3');
    assert.deepEqual(game.platforms, ['PS2', 'Wii']);
  }
  assert.ok(searchConsoles('final fantasy 7').some((g) => g.title.startsWith('Final Fantasy VII')));
  assert.deepEqual(searchConsoles('constructor zzzz'), []);
});
