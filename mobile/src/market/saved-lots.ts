/** Shortlist only: store opaque public lot IDs, never bid/contact/payment data. */
const MAX_SAVED_LOTS = 200;
export function parseSavedLotIds(raw:string|null):string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 180))].slice(0,MAX_SAVED_LOTS);
  } catch { return []; }
}
export function toggleSavedLotId(ids:string[], id:string):string[] {
  if (ids.includes(id)) return ids.filter(item => item !== id);
  if (!id || id.length > 180 || ids.length >= MAX_SAVED_LOTS) return ids;
  return [...ids,id];
}

/** A saved lot: its ID, when it was saved, and what the card said then, so changes can be told later. */
export type SavedEntry = { id: string; savedAt: number | null; seen?: { title: string; category: string; price: number; qty: number } };

const isEntry = (value: unknown): value is SavedEntry => {
  const entry = value as SavedEntry;
  return Boolean(entry) && typeof entry.id === 'string' && entry.id.length > 0 && entry.id.length <= 180;
};
function clean(entry: SavedEntry): SavedEntry {
  const seen = entry.seen;
  const good = seen && typeof seen.title === 'string' && typeof seen.category === 'string' && Number.isFinite(seen.price) && Number.isFinite(seen.qty);
  return { id: entry.id, savedAt: Number.isFinite(entry.savedAt) ? entry.savedAt : null,
    ...(good && { seen: { title: seen.title.slice(0, 200), category: seen.category, price: seen.price, qty: seen.qty } }) };
}
/** Reads the dated list. With none yet, the older list of bare IDs is carried over, undated. */
export function parseSavedEntries(raw: string | null, legacy: string | null = null): SavedEntry[] {
  if (!raw) return parseSavedLotIds(legacy).map(id => ({ id, savedAt: null }));
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const byId = new Map<string, SavedEntry>();
    for (const item of value) if (isEntry(item) && !byId.has(item.id)) byId.set(item.id, clean(item));
    return [...byId.values()].slice(0, MAX_SAVED_LOTS);
  } catch { return []; }
}
export function toggleSavedEntry(entries: SavedEntry[], id: string, now: number): SavedEntry[] {
  const ids = entries.map(entry => entry.id), next = toggleSavedLotId(ids, id);
  if (next === ids) return entries;
  return next.length < ids.length ? entries.filter(entry => entry.id !== id) : [...entries, { id, savedAt: now }];
}
/** Puts removed entries back where they were. Ones saved again in the meantime are not doubled. */
export function restoreSavedEntries(entries: SavedEntry[], removed: { entry: SavedEntry; index: number }[]): SavedEntry[] {
  const next = [...entries];
  for (const { entry, index } of [...removed].sort((a, b) => a.index - b.index)) {
    if (next.length < MAX_SAVED_LOTS && !next.some(item => item.id === entry.id)) next.splice(index, 0, entry);
  }
  return next;
}
