// Writes the question for an AI chat that asks for recommendations.
const HOW_MANY = 6;
/** The longest list that goes in a link, counted the way a link writes it. */
export const ROOM = 20_000;
const sizeOf = (text) => encodeURIComponent(text).length;

/**
 * Turns [heading, titles] pairs into text that fits. Every group gets what it needs up to a fair share, and the last one,
 * which is the longest, gets what is left. Returns { text, whole }.
 */
export function fitLists(lists, room = ROOM) {
  let left = room, whole = true;
  const text = lists.map(([heading, titles], i) => {
    const share = left / (lists.length - i > 1 ? 2 : 1), kept = [];
    let used = sizeOf(`${heading}: \n\n`);
    for (const title of titles) {
      const size = sizeOf(`${title}; `);
      if (used + size > share) { whole = false; break; }
      kept.push(title);
      used += size;
    }
    left -= used;
    return kept.length ? `${heading}: ${kept.join('; ')}` : '';
  }).filter(Boolean).join('\n\n');
  return { text, whole };
}

const formatRules = ({ link }, origin) => [
  'For each one, show a picture of its cover, and below it one line exactly like this: Title | short reason why it suits me',
  `End with one link that saves only the new ones to my site, in this form, with %20 for spaces: ${origin}/${link}Title~reason|Title~reason`,
];
const notAgain = (told) => told.length > 0 && `Suggested before, so not again: ${told.join('; ')}.`;

/** `subject` is described in recommend.js. `told` are titles suggested or turned down before. */
export function firstQuestion(subject, { wish, told, lists, note, origin }) {
  return [
    `Recommend ${HOW_MANY} ${subject.noun} I do not know yet. ${wish ? `What I feel like: ${wish}.` : 'Surprise me, based on my taste.'}`,
    'These rules count for this whole chat, also when I ask for more or change my mind:',
    [
      `Never suggest anything on my lists below, under its English or its original name${subject.alsoNot}.`,
      'Check each title against every list before you answer. If it is there, replace it.',
      'My lists mean different things, and each one says what. Use what I loved as the guide and what I dropped as a warning.',
      'Never repeat a title from earlier in this chat.',
      'Always answer in the format below, follow-ups too.',
    ].map((rule, i) => `${i + 1}. ${rule}`).join('\n'),
    formatRules(subject, origin).join('\n'),
    notAgain(told),
    lists && `MY LISTS\n${lists}`,
    note,
  ].filter(Boolean).join('\n\n');
}

/** For the same chat, which slowly forgets what it was told first. */
export function moreQuestion(subject, { wish, told, warnings, origin }) {
  return [
    `Give me ${HOW_MANY} more ${subject.noun}, all different from the ones before.${wish ? ` What I feel like now: ${wish}.` : ''}`,
    `Go back to my lists at the start of this chat and check every title against them. Nothing I have already finished, started, dropped or planned${subject.alsoNot}. If you cannot see my lists any more, say so instead of guessing.`,
    warnings,
    notAgain(told),
    ...formatRules(subject, origin),
  ].filter(Boolean).join('\n\n');
}
