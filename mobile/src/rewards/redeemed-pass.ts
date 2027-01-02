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
/** The pass is also noted when it is granted, so restarting the app cannot grant or replay it again. */
const grantedKey = 'swabhimaan.sample.granted-pass.v1';
export async function grantedPass(account: string): Promise<boolean> {
  return Boolean(parse(await AsyncStorage.getItem(grantedKey).catch(() => null))[account]);
}
export async function rememberGrantedPass(account: string) {
  const records = parse(await AsyncStorage.getItem(grantedKey).catch(() => null));
  if (!records[account]) await AsyncStorage.setItem(grantedKey, JSON.stringify({ ...records, [account]: new Date().toISOString() })).catch(() => {});
}
/** Another tab of the web review spent the pass. */
export function watchRedeemedPass(changed: () => void) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const listen = (event: StorageEvent) => { if (event.key === key) changed(); };
  window.addEventListener('storage', listen);
  return () => window.removeEventListener('storage', listen);
}
