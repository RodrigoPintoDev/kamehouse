// What the timer says and when. Knows nothing about sound or the page.
export const MAX_SECONDS = 60 * 60;
const FINAL = 10; // the last seconds can be counted one by one
const START_GAP = 3; // seconds the first announcement needs before the next one

/** The recorded clips that say a time, such as 5 minutes 20. */
export function clipsFor(left) {
  const minutes = Math.floor(left / 60), seconds = left % 60;
  if (!minutes) return seconds % 5 ? [`n${seconds}`, 'seconds'] : [`s${seconds}`];
  return seconds ? [`m${minutes}`, `n${seconds}`] : [`m${minutes}`];
}

/** Returns { at, clips } pairs, with `at` in seconds from the start. */
export function cuesFor({ total, every, countLast }) {
  const cues = [{ at: 0, clips: clipsFor(total) }];
  for (let left = Math.ceil(total / every - 1) * every; left > 0; left -= every) {
    if (total - left >= START_GAP && !(countLast && left <= FINAL)) cues.push({ at: total - left, clips: clipsFor(left) });
  }
  if (countLast) for (let left = Math.min(FINAL, total - START_GAP); left > 0; left--) cues.push({ at: total - left, clips: [`n${left}`] });
  cues.push({ at: total, clips: ['done'] });
  return cues;
}

/** "5:30" */
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
