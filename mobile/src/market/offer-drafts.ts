import AsyncStorage from '@react-native-async-storage/async-storage';

/** What a buyer has typed into the offer sheet for one lot, kept as text exactly as typed. */
export type OfferDraft = { priceText: string; qtyText: string };
export type OfferDrafts = Record<string, OfferDraft>;

// Kept on this phone only. Verification can unmount the market screen, so the typed
// offer has to outlive the screen's own state to come back ready to send.
const KEY = 'swabhimaan.offerDrafts.v1';
let cache: OfferDrafts = {};
let loaded = false;

function clean(value: unknown): OfferDrafts {
  if (!value || typeof value !== 'object') return {};
  const out: OfferDrafts = {};
  for (const [lotId, draft] of Object.entries(value as Record<string, unknown>)) {
    const d = draft as Partial<OfferDraft> | null;
    if (d && typeof d.priceText === 'string' && typeof d.qtyText === 'string' && (d.priceText || d.qtyText))
      out[lotId] = { priceText: d.priceText.slice(0, 16), qtyText: d.qtyText.slice(0, 16) };
  }
  return out;
}

/** Drafts already in memory (empty until the first load finishes). */
export function currentOfferDrafts(): OfferDrafts {
  return cache;
}

export function offerDraftsLoaded(): boolean {
  return loaded;
}

export async function loadOfferDrafts(): Promise<OfferDrafts> {
  if (loaded) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    cache = { ...clean(raw ? JSON.parse(raw) : null), ...cache };
  } catch {
    // A broken or missing entry only means there is no saved draft.
  }
  loaded = true;
  return cache;
}

export function saveOfferDrafts(next: OfferDrafts): void {
  cache = clean(next);
  void AsyncStorage.setItem(KEY, JSON.stringify(cache)).catch(() => {});
}

/** Forget every saved offer, for example when the buyer signs out. */
export function clearOfferDrafts(): void {
  cache = {};
  void AsyncStorage.removeItem(KEY).catch(() => {});
}
