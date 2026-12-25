// A plain page with the whole anime list, so an AI chat that opens the link can read it.
// It answers at /anime-list and holds nothing that is not public on AniList.
import { fetchLists, OWNER, ProfileNotFound } from '../js/lists/anilist.js';
import { sections, seenCount, topGenres } from '../js/lists/taste.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const page = (title, body) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${esc(title)}</title><body style="font:16px/1.5 system-ui;max-width:70ch;margin:auto;padding:16px"><h1>${esc(title)}</h1>${body}</body></html>`;

export default async function handler(req, res) {
  const user = /^\w{2,20}$/.test(req.query.user ?? '') ? req.query.user : OWNER;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  try {
    const data = await fetchLists(user);
    const lists = [['Genres watched most', topGenres(data)], ...sections(data, true)].map(([heading, lines]) => `<h2>${esc(heading)}</h2><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`).join('');
    res.setHeader('cache-control', 'public, s-maxage=900, stale-while-revalidate=86400');
    res.status(200).send(page(`${data.user.name}'s anime list`, `<p>${seenCount(data)} anime seen. Live from <a href="${esc(data.user.siteUrl)}">AniList</a>.</p>${lists}`));
  } catch (err) {
    const missing = err instanceof ProfileNotFound;
    res.status(missing ? 404 : 502).send(page(missing ? 'No public AniList profile with that name' : 'AniList did not answer, try again in a minute', ''));
  }
}
