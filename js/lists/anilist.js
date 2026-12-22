// Talks to AniList. Public profiles only, so no sign-in is needed.
const API = 'https://graphql.anilist.co';
const QUERY = `query ($user: String) {
  anime: MediaListCollection(userName: $user, type: ANIME) { ...lists user { name siteUrl } }
  manga: MediaListCollection(userName: $user, type: MANGA) { ...lists }
}
fragment lists on MediaListCollection {
  lists { isCustomList entries { status score(format: POINT_10_DECIMAL) progress updatedAt
    media { id siteUrl title { userPreferred } episodes chapters coverImage { large } nextAiringEpisode { episode airingAt } } } }
}`;

export class ProfileNotFound extends Error {}

/** Custom lists repeat entries, so keep one per title, latest first. */
function uniqueEntries(collection) {
  const entries = (collection?.lists ?? []).flatMap((l) => l.entries);
  return [...new Map(entries.map((e) => [e.media.id, e])).values()].sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function fetchLists(user) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { user } }),
  });
  const { data, errors } = await res.json().catch(() => ({}));
  if (res.status === 404 || /not found|private/i.test(errors?.[0]?.message ?? '')) throw new ProfileNotFound();
  if (!res.ok || !data?.anime) throw new Error(`AniList answered ${res.status}`);
  return { user: data.anime.user, anime: uniqueEntries(data.anime), manga: uniqueEntries(data.manga) };
}

/** Accepts a username or a pasted profile link. */
export const usernameFrom = (text) => text.trim().replace(/^.*anilist\.co\/user\/([^/]+).*$/, '$1');
