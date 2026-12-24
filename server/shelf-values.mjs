// Reads what the daily jobs need out of a saved shelf.
import { currentId } from '../js/pops/renamed.js';

/** Ids with this mark. */
export const marked = (values, mark) => new Set(Object.entries(values.marks?.value ?? {}).filter(([, m]) => m === mark).map(([id]) => currentId(id)));
/** The site's Pops, with those of the collections added on this shelf. */
export const popsOf = (values, items) => [...items, ...(values.collections?.value ?? []).flatMap((c) => c.items ?? [])];
