// What an AI chat needs to know to recommend anime.
import { addSubject } from '../lib/recommend.js';
import { addSuggestions, savedSuggestions } from './suggestions.js';
import { sections, titleOf, topGenres } from './taste.js';

/** `user` and `lists` return what is on screen now. */
export function offerAnime({ user, lists, onAdded }) {
  addSubject({
    name: 'anime', link: '#suggest=', noun: 'anime', alsoNot: ', and also no other season, film or spin-off of it', ask: 'What do you feel like watching?', example: 'Short, funny, no romance', onAdded,
    lists: (full) => lists() && [['Genres I watch most', topGenres(lists()).slice(0, 8)], ...sections(lists(), full)],
    page: () => `The lists above leave out the least known titles. The complete lists are here, open them if you can: ${location.origin}/anime-list?user=${encodeURIComponent(user())}`,
    warnings() {
      const dropped = lists()?.anime.filter((e) => e.status === 'DROPPED').map((e) => titleOf(e.media)) ?? [];
      return dropped.length > 0 && `I dropped these, so nothing similar: ${dropped.join('; ')}.`;
    },
    told: () => savedSuggestions().map((s) => s.title),
    add: (pairs) => addSuggestions(pairs, lists()?.anime),
  });
}
