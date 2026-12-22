// Asks an AI chat for recommendations and brings its answer back. The site itself uses no AI.
import { $, closeOnOutsideTap, copyText, toast } from '../lib/dom.js';
import { addSuggestions, LINK, parseSuggestions } from './suggestions.js';
import { sections, summarise } from './taste.js';

const CHATS = { chatgpt: 'https://chatgpt.com/?q=', claude: 'https://claude.ai/new?q=' };
let context;

const listUrl = () => `${location.origin}/anime-list?user=${encodeURIComponent(context.user())}`;

function question() {
  const wish = $('wish').value.trim();
  const taste = context.lists() && summarise(context.lists());
  return [
    'Recommend 6 anime for me.',
    wish ? `What I feel like: ${wish}.` : 'Surprise me, based on my taste.',
    `Everything I have watched, dropped and planned is here, please open it first: ${listUrl()}`,
    taste && `In short: ${taste.seen} anime seen. Top genres: ${taste.genres.slice(0, 6).join(', ')}.${taste.rated.length ? ` Best scored: ${taste.rated.slice(0, 8).join(', ')}.` : ''}`,
    'Do not suggest anything that is on that list. If you cannot open it, say so and ask me to paste it.',
    'Write one line per anime, exactly like this: Title | short reason why it suits me',
    `Then finish with one link that saves them to my site, in this form, with %20 for spaces: ${location.origin}/${LINK}Title~reason|Title~reason`,
  ].filter(Boolean).join('\n');
}

const fullList = () => sections(context.lists()).map(([heading, lines]) => `${heading}: ${lines.join('; ')}`).join('\n\n');

async function addFrom(text) {
  const pairs = parseSuggestions(text);
  if (!pairs.length) return toast('No suggestions found. Copy the whole answer, with its "Title | reason" lines.');
  try {
    const { added, message } = await addSuggestions(pairs, context.lists()?.anime);
    toast(message);
    if (added) context.onAdded();
    return added;
  } catch { toast('AniList did not answer. Try again in a minute.'); }
}

export const openRecommend = () => $('recommend').showModal();

/** Takes suggestions from a link that was opened, or from text shared to the installed app. */
export function receiveSuggestions() {
  const shared = new URLSearchParams(location.search);
  const text = location.hash.startsWith(LINK) ? location.hash : ['title', 'text', 'url'].map((k) => shared.get(k)).filter(Boolean).join('\n');
  if (!text) return;
  history.replaceState(null, '', `${location.pathname}#anime`);
  addFrom(text);
}

export function initRecommend(ctx) {
  context = ctx;
  closeOnOutsideTap('recommend');
  $('recommend').addEventListener('click', async ({ target }) => {
    const chat = CHATS[target.dataset.chat];
    if (chat) {
      // Copied too, because the chat apps do not always fill the question in.
      navigator.clipboard?.writeText(question()).catch(() => {});
      window.open(chat + encodeURIComponent(question()), '_blank', 'noopener');
    }
    if (target.id === 'copy-question') {
      if (!context.lists()) return toast('Your list is still loading. Try again in a moment.');
      copyText(`${question()}\n\nMy list, in case the link does not open:\n\n${fullList()}`, 'Copied with your full list. Paste it in any AI chat.');
    }
    if (target.id === 'add-answer' && await addFrom($('answer').value)) { $('answer').value = ''; $('recommend').close(); }
  });
}
