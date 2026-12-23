// What an AI chat needs to know to recommend games. Games are only on this device, so the question carries the list.
import { joined } from '../lib/dom.js';
import { addSubject, outcome } from '../lib/recommend.js';
import { hoursText } from './card.js';
import { addGames, allGames, STATUSES } from './games.js';
import { findGames } from './sources.js';

const SHORT_LIST = 2500; // characters, so the question still fits in a link

const mostTelling = (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.hours ?? 0) - (a.hours ?? 0);

function describe(g) {
  const facts = joined([hoursText(g.hours), g.rating && `${g.rating}/10`, g.platform]);
  return facts ? `${g.title} (${facts})` : g.title;
}

const byStatus = () => Object.entries(STATUSES).map(([status, name]) => {
  const games = allGames().filter((g) => g.status === status).sort(mostTelling);
  return games.length ? `${name}: ${games.map(describe).join('; ')}` : '';
}).filter(Boolean);

function topGenres() {
  const counts = {};
  for (const g of allGames()) if (['playing', 'played'].includes(g.status)) for (const genre of g.genres ?? []) counts[genre] = (counts[genre] ?? 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([genre, count]) => `${genre} (${count})`).join(', ');
}

async function addSuggestedGames(pairs) {
  const found = await findGames(pairs.map(([title]) => title));
  const games = new Map();
  found.forEach((g, i) => { if (g && !games.has(g.id)) games.set(g.id, { ...g, status: 'want', reason: pairs[i][1] }); });
  const missing = pairs.filter((_, i) => !found[i]).map(([title]) => title);
  const added = addGames([...games.values()]);
  return { added, message: outcome(added, pairs.length - added - missing.length, missing) };
}

export function offerGames(onAdded) {
  addSubject({
    name: 'games', link: '#suggest-games=', noun: 'video games', ask: 'What do you feel like playing?', example: 'Co-op, under 20 hours, on Switch', onAdded,
    about() {
      const list = byStatus().join('\n');
      const genres = topGenres();
      return [
        list && `My games:\n${list.length > SHORT_LIST ? `${list.slice(0, SHORT_LIST).replace(/;[^;]*$/, '')}, and more` : list}`,
        genres && `Genres I play most: ${genres}.`,
        list && 'Do not suggest a game that is on that list.',
      ];
    },
    fullList: () => byStatus().join('\n\n') || 'No games yet.',
    add: addSuggestedGames,
  });
}
