// Asks an AI chat for recommendations and brings its answer back. The site itself uses no AI.
// Anime and games each describe themselves with addSubject, and share this dialog.
import { $, closeOnOutsideTap, copyText, joined, plural, toast } from './dom.js';
import { parseAnswer } from './answers.js';
import { KEYS, load, save } from './storage.js';

const CHATS = { chatgpt: 'https://chatgpt.com/?q=', claude: 'https://claude.ai/new?q=' };
const subjects = {};
let subject;

/**
 * name, link ("#suggest="), noun ("anime"), ask (the label above the wish), example,
 * about() describes the list briefly, fullList() describes all of it or is null while loading,
 * add(pairs) saves suggestions and returns { added, message }, onAdded() shows them.
 */
export const addSubject = (s) => { subjects[s.name] = s; };

function question() {
  const wish = $('wish').value.trim();
  return [
    `Recommend 6 ${subject.noun} for me.`,
    wish ? `What I feel like: ${wish}.` : 'Surprise me, based on my taste.',
    ...subject.about(),
    `Write one line per suggestion, exactly like this: Title | short reason why it suits me`,
    `Then finish with one link that saves them to my site, in this form, with %20 for spaces: ${location.origin}/${subject.link}Title~reason|Title~reason`,
  ].filter(Boolean).join('\n');
}

async function addFrom(text, to = subject) {
  const pairs = parseAnswer(text);
  if (!pairs.length) return toast('No suggestions found. Copy the whole answer, with its "Title | reason" lines.');
  toast('Looking them up.');
  try {
    const { added, message } = await to.add(pairs);
    toast(message);
    if (added) to.onAdded();
    return added;
  } catch { toast('The lookup did not answer. Try again in a minute.'); }
}

/** One sentence about what happened to the suggestions. */
export const outcome = (added, skipped, missing) => `${joined([
  added ? `Added ${plural(added, 'suggestion')}` : 'Nothing new to add',
  skipped && `${skipped} already on your list`,
  missing.length && `not found: ${missing.join(', ')}`,
])}.`;

export function openRecommend(name) {
  subject = subjects[name];
  $('wish-label').textContent = subject.ask;
  $('wish').placeholder = subject.example;
  $('recommend').showModal();
}

/** Takes suggestions from a link that was opened, or from text shared to the installed app. */
export function receiveSuggestions() {
  const shared = new URLSearchParams(location.search);
  const text = location.hash.startsWith('#suggest') ? location.hash : ['title', 'text', 'url'].map((k) => shared.get(k)).filter(Boolean).join('\n');
  if (!text) return;
  // Without a link in the text, it answers whatever was asked last.
  const to = Object.values(subjects).find((s) => text.includes(s.link)) ?? subjects[load(KEYS.asked)] ?? subjects.anime;
  history.replaceState(null, '', `${location.pathname}#${to.name}`);
  addFrom(text, to);
}

export function initRecommend() {
  closeOnOutsideTap('recommend');
  $('recommend').addEventListener('click', async ({ target }) => {
    const chat = CHATS[target.dataset.chat];
    if (chat || target.id === 'copy-question') save(KEYS.asked, subject.name);
    if (chat) {
      // Copied too, because the chat apps do not always fill the question in.
      navigator.clipboard?.writeText(question()).catch(() => {});
      window.open(chat + encodeURIComponent(question()), '_blank', 'noopener');
    }
    if (target.id === 'copy-question') {
      const list = subject.fullList();
      if (list == null) return toast('Your list is still loading. Try again in a moment.');
      copyText(`${question()}\n\nMy full list:\n\n${list}`, 'Copied with your full list. Paste it in any AI chat.');
    }
    if (target.id === 'add-answer' && await addFrom($('answer').value)) { $('answer').value = ''; $('recommend').close(); }
  });
}
