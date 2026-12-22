// Describes an anime list in plain words, for a person or an AI to read. Used by the page and by api/anime.js.
const DONE = ['COMPLETED', 'REPEATING'];
const names = (entries) => entries.map((e) => e.media.title.userPreferred);
const withStatus = (data, ...statuses) => data.anime.filter((e) => statuses.includes(e.status));

export function summarise(data) {
  const seen = withStatus(data, ...DONE, 'CURRENT');
  const genres = {};
  for (const e of seen) for (const g of e.media.genres ?? []) genres[g] = (genres[g] ?? 0) + 1;
  return {
    seen: seen.length,
    genres: Object.entries(genres).sort((a, b) => b[1] - a[1]).map(([name, count]) => `${name} (${count})`),
    favourites: data.user.favourites?.anime.nodes.map((n) => n.title.userPreferred) ?? [],
    rated: data.anime.filter((e) => e.score).sort((a, b) => b.score - a.score).map((e) => `${e.media.title.userPreferred} (${e.score}/10)`),
    watching: names(withStatus(data, 'CURRENT')),
    dropped: names(withStatus(data, 'DROPPED')),
    paused: names(withStatus(data, 'PAUSED')),
    planning: names(withStatus(data, 'PLANNING')),
    completed: names(withStatus(data, ...DONE)),
  };
}

/** [heading, lines] pairs, most telling first in case the reader only gets the start. */
export function sections(data) {
  const s = summarise(data);
  return [
    ['Genres watched most', s.genres],
    ['Favourites', s.favourites],
    ['Scored, best first', s.rated],
    ['Watching now', s.watching],
    ['Dropped', s.dropped],
    ['Paused', s.paused],
    ['Already planning to watch', s.planning],
    ['Completed', s.completed],
  ].filter(([, lines]) => lines.length);
}
