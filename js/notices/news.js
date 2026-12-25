// Works out what is new since last time. Used on the page for the history, and on the server for phone notifications.
// `state` remembers the last look: { ran, since, seen, dates, waiting }.
import { titleOf } from '../lists/taste.js';

const isDay = (date) => date?.length === 10;
const longDate = (day) => new Date(`${day}T12:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const plain = (p) => [p.name, p.finish, p.chaseFinish?.toLowerCase()].filter(Boolean).join(', ');

/** Wanted Pops that can only be pre-ordered so far. */
export const waitingFor = (pops, isWanted) => pops.filter((p) => p.preorder && isWanted(p.id)).map((p) => p.id);

/** Wanted Pops that could only be pre-ordered last time, and are out now. */
export const releaseNews = (pops, isWanted, { waiting = [] }, today) => pops.filter((p) => p.preorder === false && waiting.includes(p.id) && isWanted(p.id))
  .map((p) => ({ id: `released:${p.id}`, at: today, title: `${p.name} is out`, text: `${p.franchise} Pop${p.number ? ` #${p.number}` : ''}, on your want list`, image: p.images[0] ?? null, link: '#wants', pop: p.id }));

export const firstState = (pops, games, today, waiting = []) => ({ waiting, ran: today, since: today, seen: pops.filter((p) => p.added === today).map((p) => p.id), dates: datesOf(games) });
const datesOf = (games) => Object.fromEntries(games.filter((g) => g.checked).map((g) => [g.id, g.released ?? '']));

export function popNews(pops, { since, seen }) {
  return pops.filter((p) => p.added && (p.added > since || (p.added === since && !seen.includes(p.id))))
    .map((p) => ({ id: `pop:${p.id}`, at: p.added, title: `New ${p.franchise} Pop`, text: `${plain(p)}${p.number ? `, #${p.number}` : ''}`, image: p.images[0] ?? null, link: '#pops', pop: p.id }));
}

export function gameNews(games, { ran, dates }, today) {
  return games.flatMap((g) => {
    const before = dates[g.id];
    const notice = { at: today, image: g.cover, link: '#games', game: g.id };
    if (before == null || !isDay(g.released)) return [];
    if (g.released > ran && g.released <= today) return [{ ...notice, id: `out:${g.id}`, title: `${g.title} is out`, text: longDate(g.released) }];
    if (g.released > today && g.released !== before) return [{ ...notice, id: `date:${g.id}:${g.released}`, title: `${g.title} ${isDay(before) ? 'moved to a new date' : 'has a release date'}`, text: longDate(g.released) }];
    return [];
  });
}

export function nextState(pops, games, state, today, waiting = []) {
  const since = pops.reduce((last, p) => (p.added > last ? p.added : last), state.since);
  return { waiting, ran: today, since, seen: pops.filter((p) => p.added === since).map((p) => p.id), dates: datesOf(games) };
}

/** Offers that were not there last time. `told` are the ids already sent. */
export const dealNews = (deals, told, since) => deals.filter((d) => d.at >= since && !told.includes(d.id));

/** Games to hear about that are on sale. `sales` maps their ids to { store, price, before, url, at }. */
export const saleNews = (games, sales) => games.filter((g) => g.sale && sales[g.id]).map((g) => {
  const { store, price, before, url, at } = sales[g.id];
  return { id: `deal:sale:${g.id}:${price}`, at, title: `${g.title} for €${price.toFixed(2)}`, text: `${store}, was €${before.toFixed(2)}`, image: g.cover, link: url };
});

/** Anime and films on the list that started in the last month. */
const PREMIERE_DAYS = 30;
export function premieres(entries, today) {
  const oldest = new Date(Date.parse(today) - PREMIERE_DAYS * 864e5).toISOString().slice(0, 10);
  return entries.filter((e) => ['PLANNING', 'CURRENT'].includes(e.status)).flatMap(({ media: m }) => {
    const { year, month, day } = m.startDate ?? {};
    const at = year && month && day ? [year, month, day].map((n) => String(n).padStart(2, '0')).join('-') : null;
    if (!at || at > today || at < oldest) return [];
    return [{ id: `start:${m.id}`, at, title: `${titleOf(m)} is out`, text: m.format === 'MOVIE' ? 'Film' : 'First episode', image: m.coverImage.large, link: '#anime' }];
  });
}

/** The groups in the history, by how an id starts. */
export const CATEGORIES = { pops: ['Pops', /^(pop|released):/], games: ['Games', /^(out|date):/], deals: ['Offers', /^deal:/], anime: ['Anime', /^start:/] };

const KEEP = 150;
/** Puts fresh news first. Notices of single episodes, from before, are dropped. */
export function withNews(list, news) {
  const fresh = news.filter((n) => !list.some((old) => old.id === n.id));
  const renamed = new Map(news.filter((n) => n.id.startsWith('start:')).map((n) => [n.id, n.title]));
  return [...fresh, ...list.map((n) => (renamed.has(n.id) ? { ...n, title: renamed.get(n.id) } : n))].filter((n) => !n.id.startsWith('ep:')).slice(0, KEEP);
}

/** Phones get one notification for many Pops, not one each. */
export const grouped = (news) => (news.length > 3
  ? [{ title: `${news.length} ${news[0].title.replace(/^New/, 'new').replace(/Pop$/, 'Pops')}`, text: news.map((n) => n.text).join(' · ').slice(0, 300), link: '#notices' }]
  : news);
