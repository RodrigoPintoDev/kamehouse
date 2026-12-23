// The consoles to choose from, and the short names for how other sites write them.
const CONSOLES = ['PC', 'PS5', 'PS4', 'PS3', 'PS2', 'PS1', 'PSP', 'PS Vita', 'Switch 2', 'Switch', 'Wii U', 'Wii', 'GameCube', 'Nintendo 64', 'SNES', 'NES', '3DS', 'DS', 'Game Boy Advance', 'Game Boy Color', 'Game Boy',
  'Xbox Series', 'Xbox One', 'Xbox 360', 'Xbox', 'Dreamcast', 'Saturn', 'Mega Drive', 'Master System', 'Game Gear', 'Mobile'];
const NAMES = [
  [/^(microsoft )?windows|^pc$|linux|macos|steam/i, 'PC'], [/android|ios|iphone|mobile/i, 'Mobile'], [/^(playstation|ps) ?([2-5])$/i, (m) => `PS${m[2]}`], [/^playstation$/i, 'PS1'],
  [/playstation portable/i, 'PSP'], [/vita/i, 'PS Vita'], [/switch 2/i, 'Switch 2'], [/switch/i, 'Switch'], [/^xbox series/i, 'Xbox Series'], [/super nintendo|super famicom/i, 'SNES'],
  [/^nintendo entertainment|^famicom/i, 'NES'], [/nintendo 3ds/i, '3DS'], [/nintendo ds/i, 'DS'], [/genesis|mega drive/i, 'Mega Drive'], [/gamecube/i, 'GameCube'], [/saturn/i, 'Saturn'],
];

export function consoleName(name) {
  const known = CONSOLES.find((c) => c.toLowerCase() === name.trim().toLowerCase());
  if (known) return known;
  for (const [pattern, short] of NAMES) { const m = name.match(pattern); if (m) return typeof short === 'string' ? short : short(m); }
  return name;
}

/** The consoles a game came out on, then all others. A name typed in earlier stays available. */
export function consoleChoices(platforms = [], chosen = '') {
  const own = [...new Set(platforms.map(consoleName))].filter((c) => CONSOLES.includes(c)).sort((a, b) => CONSOLES.indexOf(a) - CONSOLES.indexOf(b));
  if (chosen && !CONSOLES.includes(chosen)) own.unshift(chosen);
  return { own, others: CONSOLES.filter((c) => !own.includes(c)) };
}
