import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { clock, cuesFor, MAX_SECONDS } from '../js/timer/cues.js';

const voice = JSON.parse(readFileSync(new URL('../voice/en.json', import.meta.url)));

test('5:30 with a voice every 10 seconds', () => {
  const cues = cuesFor({ total: 330, every: 10, countLast: false });
  assert.equal(cues.length, 34);
  assert.deepEqual(cues.slice(0, 2), [{ at: 0, clips: ['m5', 'n30'] }, { at: 10, clips: ['m5', 'n20'] }]);
  assert.deepEqual(cues.at(-2), { at: 320, clips: ['n10', 'seconds'] });
  assert.deepEqual(cues.at(-1), { at: 330, clips: ['done'] });
  assert.equal(clock(330), '5:30');
});

test('every length has recordings, in order and without overlaps', () => {
  for (let total = 5; total <= MAX_SECONDS; total += total < 200 ? 1 : 97) for (const every of [5, 10, 15, 20, 30, 60]) for (const countLast of [true, false]) {
    let free = 0;
    for (const { at, clips } of cuesFor({ total, every, countLast })) {
      assert.ok(at >= free, `${total}/${every}/${countLast} overlaps at ${at}`);
      free = at + clips.reduce((sum, name) => { assert.ok(voice[name], name); return sum + voice[name][1] / 16000; }, 0);
    }
  }
});
