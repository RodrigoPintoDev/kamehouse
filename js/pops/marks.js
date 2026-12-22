// The Have and Want marks. Nothing else reads or writes them.
import { keepStorage, KEYS, load, save } from '../lib/storage.js';

export const MARKS = { have: 'Have', want: 'Want' };
const listeners = [];
let marks = load(KEYS.marks, {});

const changed = () => listeners.forEach((listener) => listener());
export const onMarksChange = (listener) => listeners.push(listener);

export const markOf = (id) => marks[id] ?? '';
export const idsMarked = (mark) => Object.keys(marks).filter((id) => marks[id] === mark);

function store() {
  const saved = save(KEYS.marks, marks);
  keepStorage();
  changed();
  return saved;
}

/** Sets a mark, or clears it when it is already set. Returns false if it could not be saved. */
export function toggleMark(id, mark) {
  marks = load(KEYS.marks, {}); // another tab may have saved since this one loaded
  if (marks[id] === mark) delete marks[id]; else marks[id] = mark;
  return store();
}

export function addMarks({ have, want }) {
  for (const id of want) marks[id] = 'want';
  for (const id of have) marks[id] = 'have';
  return store();
}

addEventListener('storage', (e) => {
  if (e.key !== KEYS.marks) return;
  marks = load(KEYS.marks, {});
  changed();
});
