// Ids that changed when duplicates were merged on 22 December 2026, so marks made before then still count.
const RENAMED = {
  'pop-ride-one-piece-nami-on-tony-tony-chopper': 'ride-153-standard',
  'pop-ride-one-piece-mihawk-on-hitsugibune': 'ride-156-standard',
  'pop-ride-one-piece-brook-with-shark-submerge': 'ride-141-standard',
  'pop-1885-standard': 'tv-1885-standard',
  'live-action-one-piece-miss-wednesday': 'tv-1950-standard',
  'pop-one-piece-demonio-fleur': 'pop-2572-standard',
  'pop-one-piece-poster-sanji-wanted': 'pop-2571-standard',
  'pop-one-piece-roronoa-zoro-dressrosa-arc-glow': 'pop-2514-standard',
  'pop-one-piece-roronoa-zoro-shelf-sitter': 'pop-2568-standard',
  'pop-one-piece-super-oars-thriller-bark-arc': 'pop-one-piece-oars-thriller-bark-arc',
  'pop-one-piece-super-saul-with-nico-robin': 'pop-2570-standard',
  'pop-one-piece-usopp-thriller-bark-arc': 'pop-2404-standard',
  ...Object.fromEntries([1, 2, 3, 4].map((n) => [`bitty-pop-one-piece-series-${n}-bitty-pops-4-pack-chase`, `bitty-pop-one-piece-series-${n}-bitty-pops-4-pack`])),
};
export const currentId = (id) => RENAMED[id] ?? id;
