// Asks an AI chat for recommendations and brings its answer back. The site itself uses no AI.
// Anime and games each describe themselves with addSubject, and share this dialog.
import { $, closeOnOutsideTap, copyText, joined, plural, toast } from './dom.js';
import { parseAnswer } from './answers.js';
import { askChat, isChat } from './chat.js';
import { firstQuestion, fitLists, moreQuestion, ROOM } from './question.js';
import { refused } from './refused.js';
import { KEYS, load, save } from './storage.js';

const TOLD = 80; // earlier suggestions to mention
const subjects = {};
let subject;

/**
 * name, link ("#suggest="), noun ("anime"), alsoNot (what else a title on the list rules out), ask (the label above the wish), example,
 * lists(full) returns [heading, titles] pairs or null while loading, page() links to the whole list if there is one,
 * warnings() is what a chat forgets first, told() are the titles suggested before,
 * add(pairs) saves suggestions and returns { added, message }, onAdded() shows them.
 */
export const addSubject = (s) => { subjects[s.name] = s; };

const common = () => ({ wish: $('wish').value.trim(), told: [...new Set([...subject.told(), ...refused(subject.name).map((r) => r.title)])].slice(0, TOLD), origin: location.origin });

/** The question with as much of the list as fits in a link, or with all of it. */
function question(full) {
  const lists = subject.lists(full) ?? [];
  const { text, whole } = fitLists(lists, full ? Infinity : ROOM);
  return firstQuestion(subject, { ...common(), lists: text, note: whole && lists.length ? '' : subject.page() });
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
export const outcome = (added, { known = [], no = [], missing = [] }) => `${joined([
  added ? `Added ${plural(added, 'suggestion')}` : 'Nothing new to add',
  known.length && `already on your lists: ${known.join(', ')}`,
  no.length && `turned down before: ${no.join(', ')}`,
  missing.length && `not found: ${missing.join(', ')}`,
])}.`;

export function openRecommend(name) {
  subject = subjects[name];
  $('wish').ariaLabel = subject.ask;
  $('wish').placeholder = subject.example;
  $('ask-more').hidden = load(KEYS.asked) !== name;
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
    const { chat } = target.dataset, asks = isChat(chat);
    if (asks || target.id === 'copy-question') {
      if (!subject.lists()) return toast('Your list is still loading. Try again in a moment.');
      save(KEYS.asked, subject.name);
      $('ask-more').hidden = false;
    }
    if (asks) askChat(chat, question(), question(true));
    if (target.id === 'copy-question') copyText(question(true), 'Copied. Paste it in any chat.');
    if (target.id === 'ask-more') copyText(moreQuestion(subject, { ...common(), warnings: subject.warnings() }), 'Copied. Paste it in the same chat.');
    if (target.id === 'add-answer' && await addFrom($('answer').value)) { $('answer').value = ''; $('recommend').close(); }
  });
}
