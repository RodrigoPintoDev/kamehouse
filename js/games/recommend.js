// What an AI chat needs to know to recommend games. Games are only on this device, so the question carries the list.
import { fold, joined } from '../lib/dom.js';
import { addSubject, outcome } from '../lib/recommend.js';
import { isRefused } from '../lib/refused.js';
import { hoursText } from './card.js';
import { addGames, allGames } from './games.js';
import { findGames } from './sources.js';

const SCORED_WELL = 8, SCORED_LOW = 5, NOTES = 80;
const HEADINGS = {
  loved: 'Loved, so look for more like these',
  dropped: 'Dropped because I did not enjoy them, so stay away from anything similar',
  low: 'Played but scored low, so not my taste',
  playing: 'Playing now',
  want: 'Already on my want list, so not news to me',
  played: 'Played',
};
const groupOf = (g) => {
  if (g.status === 'dropped' || g.status === 'want' || !g.rating) return g.status;
  return g.rating >= SCORED_WELL ? 'loved' : g.rating <= SCORED_LOW ? 'low' : g.status;
};
const mostTelling = (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.hours ?? 0) - (a.hours ?? 0);

function describe(g) {
  const facts = joined([hoursText(g.hours), g.rating && `${g.rating}/10`, g.platform, g.status === 'dropped' && g.notes?.slice(0, NOTES)]);
  return facts ? `${g.title} (${facts})` : g.title;
}

function topGenres() {
  const counts = {};
  for (const g of allGames()) if (['playing', 'played'].includes(g.status)) for (const genre of g.genres ?? []) counts[genre] = (counts[genre] ?? 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([genre, count]) => `${genre} (${count})`);
}

export function gameLists() {
  const groups = Object.groupBy(allGames().sort(mostTelling), groupOf);
  return [['Genres I play most', topGenres()], ...Object.entries(HEADINGS).map(([group, heading]) => [heading, (groups[group] ?? []).map(describe)])].filter(([, list]) => list.length);
}

async function addSuggestedGames(pairs) {
  const found = await findGames(pairs.map(([title]) => title));
  const mine = new Set(allGames().flatMap((g) => [g.id, fold(g.title)]));
  const games = new Map(), known = [], no = [], missing = [];
  found.forEach((g, i) => {
    if (!g) missing.push(pairs[i][0]);
    else if (mine.has(g.id) || mine.has(fold(g.title))) known.push(g.title);
    else if (isRefused('games', g.id)) no.push(g.title);
    else if (!games.has(g.id)) games.set(g.id, { ...g, status: 'want', reason: pairs[i][1] });
  });
  const added = addGames([...games.values()]);
  return { added, message: outcome(added, { known, no, missing }) };
}

export function offerGames(onAdded) {
  addSubject({
    name: 'games', link: '#suggest-games=', noun: 'video games', alsoNot: ', and also no other edition, remaster or port of it', ask: 'What do you feel like playing?', example: 'Co-op, under 20 hours, on Switch', onAdded,
    lists: gameLists,
    page: () => '',
    warnings() {
      const dropped = allGames().filter((g) => g.status === 'dropped').map((g) => g.title);
      return dropped.length > 0 && `I dropped these, so nothing similar: ${dropped.join('; ')}.`;
    },
    told: () => allGames().filter((g) => g.reason).map((g) => g.title),
    add: addSuggestedGames,
  });
}
