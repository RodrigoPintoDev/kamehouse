// Describes an anime list in plain words, for a person or an AI to read. Used by the page and by api/anime.js.
const SCORED_WELL = 8, SCORED_LOW = 5;
const SEASON = /[\s:,-]*(?:\(?(?:the )?(?:final|last|\d+(?:st|nd|rd|th)|second|third|fourth) season\)?.*|season \d+.*|\bpart \d+.*|\bcour \d+.*|\s(?:II|III|IV|V)|\s[2-9])$/i;

/** The English title, or the original one when there is no English release. */
export const titleOf = (media) => media.title.english ?? media.title.userPreferred;
/** Both titles, when they differ. */
const bothTitles = (media) => (media.title.english && media.title.english.toLowerCase() !== media.title.userPreferred.toLowerCase() ? `${media.title.english} (${media.title.userPreferred})` : media.title.userPreferred);

/** One title per series: "Naruto" also stands for "Naruto: Shippuden" and every season. */
export function seriesTitles(media) {
  const kept = new Map(media.map((m) => titleOf(m).replace(SEASON, '').trim() || titleOf(m)).map((title) => [title.toLowerCase(), title]));
  const isPartOfAnother = (key) => [...key.matchAll(/: | - /g)].some((cut) => kept.has(key.slice(0, cut.index)));
  return [...kept].filter(([key]) => !isPartOfAnother(key)).map(([, title]) => title);
}

/** Every entry in one group only, best known first, because those are what an AI suggests. */
function groups(data) {
  const favourites = new Set(data.user.favourites?.anime.nodes.map((n) => n.title.userPreferred) ?? []);
  const groupOf = (e) => {
    if (e.status === 'DROPPED') return 'dropped';
    if (favourites.has(e.media.title.userPreferred) || e.score >= SCORED_WELL) return 'loved';
    if (e.score && e.score <= SCORED_LOW) return 'low';
    return { CURRENT: 'watching', REPEATING: 'loved', PAUSED: 'paused', PLANNING: 'planning' }[e.status] ?? 'completed';
  };
  const known = [...data.anime].sort((a, b) => (b.media.popularity ?? 0) - (a.media.popularity ?? 0));
  return { loved: [], low: [], dropped: [], watching: [], paused: [], planning: [], completed: [], ...Object.groupBy(known, groupOf) };
}

const HEADINGS = {
  loved: 'Loved, so look for more like these',
  dropped: 'Dropped because I did not enjoy them, so stay away from anything similar',
  low: 'Finished but scored low, so not my taste',
  watching: 'Watching now',
  paused: 'Paused, neither liked nor disliked',
  planning: 'Already planning to watch, so not news to me',
  completed: 'Completed',
};
const stoppedAt = (e) => (e.progress ? ` (stopped at episode ${e.progress}${e.media.episodes ? ` of ${e.media.episodes}` : ''})` : '');

export function topGenres(data) {
  const counts = {};
  const { dropped, planning, ...seen } = groups(data);
  for (const e of Object.values(seen).flat()) for (const g of e.media.genres ?? []) counts[g] = (counts[g] ?? 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name, count]) => `${name} (${count})`);
}
export const seenCount = (data) => data.anime.filter((e) => ['COMPLETED', 'REPEATING', 'CURRENT'].includes(e.status)).length;

/** [heading, titles] pairs, most telling first. `full` keeps every season and the Japanese titles too. */
export function sections(data, full = false) {
  const all = groups(data);
  return Object.entries(HEADINGS).map(([group, heading]) => {
    const entries = all[group];
    if (full) return [heading, entries.map((e) => bothTitles(e.media) + (group === 'dropped' ? stoppedAt(e) : ''))];
    return [heading, group === 'dropped' ? entries.map((e) => titleOf(e.media) + stoppedAt(e)) : seriesTitles(entries.map((e) => e.media))];
  }).filter(([, titles]) => titles.length);
}
