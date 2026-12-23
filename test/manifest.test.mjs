import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the installed app has the colour of the page', () => {
  const page = read('css/base.css').match(/--page: (#\w+)/)[1];
  const { background_color: background, theme_color: theme } = JSON.parse(read('site.webmanifest'));
  assert.deepEqual([background, theme], [page, page]);
  assert.ok(read('index.html').includes(`name="theme-color" content="${page}"`));
});
