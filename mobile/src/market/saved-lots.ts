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
