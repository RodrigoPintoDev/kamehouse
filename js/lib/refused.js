// Suggestions that were removed, so they are not suggested again. Kept per subject, as { id, title }.
import { KEYS, load, save } from './storage.js';

const KEPT = 150;
export const refused = (subject) => load(KEYS.refused, {})[subject] ?? [];
export const isRefused = (subject, id) => refused(subject).some((r) => r.id === id);
export const refuse = (subject, { id, title }) => save(KEYS.refused, { ...load(KEYS.refused, {}), [subject]: [{ id, title }, ...refused(subject).filter((r) => r.id !== id)].slice(0, KEPT) });
