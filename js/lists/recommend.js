// What an AI chat needs to know to recommend anime.
import { addSubject } from '../lib/recommend.js';
import { addSuggestions } from './suggestions.js';
import { sections, summarise } from './taste.js';

/** `user` and `lists` return what is on screen now. */
export function offerAnime({ user, lists, onAdded }) {
  addSubject({
    name: 'anime', link: '#suggest=', noun: 'anime', ask: 'What do you feel like watching?', example: 'Short, funny, no romance', onAdded,
    about() {
      const taste = lists() && summarise(lists());
      return [
        `Everything I have watched, dropped and planned is here, please open it first: ${location.origin}/anime-list?user=${encodeURIComponent(user())}`,
        taste && `In short: ${taste.seen} anime seen. Top genres: ${taste.genres.slice(0, 6).join(', ')}.${taste.rated.length ? ` Best scored: ${taste.rated.slice(0, 8).join(', ')}.` : ''}`,
        'Do not suggest anything that is on that list. If you cannot open it, say so and ask me to paste it.',
      ];
    },
    fullList: () => lists() && sections(lists()).map(([heading, lines]) => `${heading}: ${lines.join('; ')}`).join('\n\n'),
    add: (pairs) => addSuggestions(pairs, lists()?.anime),
  });
}
