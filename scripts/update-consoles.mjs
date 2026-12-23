// Builds data/consoles.json, the games of older consoles with their box art, from the libretro thumbnail library.
// These libraries are finished, so this only needs running by hand: node scripts/update-consoles.mjs
// It needs the GitHub command line tool, because the lists are large.
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

const CONSOLES = {
  PS1: 'Sony_-_PlayStation', PS2: 'Sony_-_PlayStation_2', PS3: 'Sony_-_PlayStation_3', PSP: 'Sony_-_PlayStation_Portable', 'PS Vita': 'Sony_-_PlayStation_Vita',
  Wii: 'Nintendo_-_Wii', 'Wii U': 'Nintendo_-_Wii_U', GameCube: 'Nintendo_-_GameCube', 'Nintendo 64': 'Nintendo_-_Nintendo_64', SNES: 'Nintendo_-_Super_Nintendo_Entertainment_System', NES: 'Nintendo_-_Nintendo_Entertainment_System',
  '3DS': 'Nintendo_-_Nintendo_3DS', DS: 'Nintendo_-_Nintendo_DS', 'Game Boy Advance': 'Nintendo_-_Game_Boy_Advance', 'Game Boy Color': 'Nintendo_-_Game_Boy_Color', 'Game Boy': 'Nintendo_-_Game_Boy',
  Dreamcast: 'Sega_-_Dreamcast', Saturn: 'Sega_-_Saturn', 'Mega Drive': 'Sega_-_Mega_Drive_-_Genesis', 'Master System': 'Sega_-_Master_System_-_Mark_III', 'Game Gear': 'Sega_-_Game_Gear', Xbox: 'Microsoft_-_Xbox', 'Xbox 360': 'Microsoft_-_Xbox_360',
};
const NOT_A_RELEASE = /\((?:[^)]*\b)?(beta|proto|demo|sample|hack|pirate|unl|aftermarket|kiosk|program|test|disc [2-9]|alt|taikenban|promo)\b[^)]*\)|\[[^\]]+\]|^\[bios\]/i;
const REGIONS = ['USA', 'World', 'Europe', 'Australia', 'United Kingdom']; // best first, then anything else

const list = (repo, path) => {
  const tree = (sha, query) => execFileSync('gh', ['api', `repos/libretro-thumbnails/${repo}/git/trees/${sha}`, '-q', query], { encoding: 'utf8', maxBuffer: 1e9 }).trim();
  return tree(tree('master', `.tree[]|select(.path=="${path}").sha`), '.tree[].path').split('\n');
};

/** "Legend of Zelda, The - Ocarina of Time (USA) (Rev 1).png" becomes "The Legend of Zelda: Ocarina of Time". */
const titleOf = (file) => file.replace(/\.png$/, '').replace(/\s*\([^)]*\)/g, '').replace(/_/g, ':').replace(/^(.+?), (The|A|An)\b/, '$2 $1').replace(/ - /g, ': ').replace(/\s*:+\s*/g, ': ').replace(/\s+/g, ' ').replace(/[: ]+$/, '').trim();
const keyOf = (title) => title.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const rank = (file) => { const i = REGIONS.findIndex((r) => file.includes(r)); return i < 0 ? REGIONS.length : i; };

const games = new Map(); // by name, because many games came out on several consoles
for (const [console_, repo] of Object.entries(CONSOLES)) {
  const best = new Map();
  for (const file of list(repo, 'Named_Boxarts')) {
    if (!file.endsWith('.png') || NOT_A_RELEASE.test(file)) continue;
    const key = keyOf(titleOf(file));
    if (key && (!best.has(key) || rank(file) < rank(best.get(key)))) best.set(key, file);
  }
  for (const [key, file] of best) {
    if (!games.has(key)) games.set(key, [titleOf(file), []]);
    games.get(key)[1].push([console_, file.slice(0, -4)]);
  }
  console.log(console_, best.size);
}
// One game per line keeps changes readable: [title, [[console, box art], ...]]
const lines = [...games.values()].sort((a, b) => a[0].localeCompare(b[0])).map((g) => JSON.stringify(g));
await writeFile(new URL('../data/consoles.json', import.meta.url), `{"repos":${JSON.stringify(CONSOLES)},"games":[\n${lines.join(',\n')}\n]}\n`);
console.log(`${games.size} games`);
