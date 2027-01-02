import AsyncStorage from '@react-native-async-storage/async-storage';

/** Sample accounts only. Remembers that a phone number's one pass was spent, so signing out cannot bring it back.
 * It is a note on this phone, never proof: a real grant and redemption belong to the server, once per account. */
const key = 'swabhimaan.sample.redeemed-pass.v1';
type Records = Record<string, string>;

function parse(raw: string | null): Records {
  try {
    const saved = JSON.parse(raw ?? 'null');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch { return {}; }
}
export async function redeemedPassAt(account: string): Promise<string | undefined> {
  const at = parse(await AsyncStorage.getItem(key).catch(() => null))[account];
  return typeof at === 'string' ? at : undefined;
}
export async function rememberRedeemedPass(account: string, at: string) {
  const records = parse(await AsyncStorage.getItem(key).catch(() => null));
  if (!records[account]) await AsyncStorage.setItem(key, JSON.stringify({ ...records, [account]: at })).catch(() => {});
}
/** Another tab of the web review spent the pass. */
export function watchRedeemedPass(changed: () => void) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const listen = (event: StorageEvent) => { if (event.key === key) changed(); };
  window.addEventListener('storage', listen);
  return () => window.removeEventListener('storage', listen);
}
