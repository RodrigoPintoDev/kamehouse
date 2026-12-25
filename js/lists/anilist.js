// Talks to AniList. Public profiles only, so no sign-in is needed.
// Also used on the server, by api/anime.js.
export const OWNER = 'Crosby'; // shown until someone picks another profile on this device
const API = 'https://graphql.anilist.co';
const QUERY = `query ($user: String) {
  anime: MediaListCollection(userName: $user, type: ANIME) { ...lists user { name siteUrl favourites { anime { nodes { title { userPreferred } } } } } }
  manga: MediaListCollection(userName: $user, type: MANGA) { ...lists }
}
fragment lists on MediaListCollection {
  lists { isCustomList entries { status score(format: POINT_10_DECIMAL) progress updatedAt
    media { id siteUrl popularity title { userPreferred english } genres seasonYear episodes chapters format startDate { year month day } coverImage { large } nextAiringEpisode { episode airingAt } } } }
}`;

export class ProfileNotFound extends Error {}

/** Custom lists repeat entries, so keep one per title, latest first. */
function uniqueEntries(collection) {
  const entries = (collection?.lists ?? []).flatMap((l) => l.entries);
  return [...new Map(entries.map((e) => [e.media.id, e])).values()].sort((a, b) => b.updatedAt - a.updatedAt);
}

async function ask(query, variables) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  return { res, ...(await res.json().catch(() => ({}))) };
}

export async function fetchLists(user) {
  const { res, data, errors } = await ask(QUERY, { user });
  if (res.status === 404 || /not found|private/i.test(errors?.[0]?.message ?? '')) throw new ProfileNotFound();
  if (!res.ok || !data?.anime) throw new Error(`AniList answered ${res.status}`);
  return { user: data.anime.user, anime: uniqueEntries(data.anime), manga: uniqueEntries(data.manga) };
}

/** Looks up anime by title. Returns one result per title, or null where AniList has none. */
export async function findAnime(titles) {
  const names = titles.map((_, i) => `$t${i}: String`).join(', ');
  const searches = titles.map((_, i) => `r${i}: Page(perPage: 1) { media(search: $t${i}, type: ANIME) { ...found } }`).join('\n');
  const { res, data } = await ask(`query (${names}) { ${searches} }
    fragment found on Media { id siteUrl title { userPreferred english } genres seasonYear episodes averageScore coverImage { large } relations { edges { relationType node { id } } } }`,
  Object.fromEntries(titles.map((title, i) => [`t${i}`, title])));
  if (!res.ok || !data) throw new Error(`AniList answered ${res.status}`);
  return titles.map((_, i) => data[`r${i}`]?.media[0] ?? null);
}

/** Maps ids to English titles, for those that have one. */
export async function englishTitles(ids) {
  const { res, data } = await ask('query ($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids) { id title { english } } } }', { ids: ids.slice(0, 50) });
  if (!res.ok || !data) throw new Error(`AniList answered ${res.status}`);
  return Object.fromEntries(data.Page.media.filter((m) => m.title.english).map((m) => [m.id, m.title.english]));
}

/** Accepts a username or a pasted profile link. */
export const usernameFrom = (text) => text.trim().replace(/^.*anilist\.co\/user\/([^/]+).*$/, '$1');
