// The Have and Want marks. Nothing else reads or writes them.
import { currentId } from './renamed.js';
import { keepStorage, KEYS, load, save } from '../lib/storage.js';

export const MARKS = { have: 'Have', want: 'Want' };
const listeners = [];
const read = () => Object.fromEntries(Object.entries(load(KEYS.marks, {})).map(([id, mark]) => [currentId(id), mark]));
let marks = read();

const changed = () => listeners.forEach((listener) => listener());
export const onMarksChange = (listener) => listeners.push(listener);

export const markOf = (id) => marks[id] ?? '';
const validIds = (ids) => (Array.isArray(ids) ? ids.filter((id) => typeof id === 'string' && /^[a-z0-9-]{1,120}$/.test(id)).map(currentId) : []);
/** Keeps only what can be a mark, for data that comes from a link or a file. */
export const cleanMarks = ({ have, want }) => ({ have: validIds(have), want: validIds(want) });

export const idsMarked = (mark) => Object.keys(marks).filter((id) => marks[id] === mark);

function store() {
  const saved = save(KEYS.marks, marks);
  keepStorage();
  changed();
  return saved;
}

/** Sets a mark, or clears it when it is already set. Returns false if it could not be saved. */
export function toggleMark(id, mark) {
  marks = read(); // another tab may have saved since this one loaded
  if (marks[id] === mark) delete marks[id]; else marks[id] = mark;
  return store();
}

export function addMarks({ have, want }) {
  for (const id of want) marks[id] = 'want';
  for (const id of have) marks[id] = 'have';
  return store();
}

/** After another tab or device changed them. */
export function reloadMarks() {
  marks = read();
  changed();
}
addEventListener('storage', (e) => { if (e.key === KEYS.marks) reloadMarks(); });
