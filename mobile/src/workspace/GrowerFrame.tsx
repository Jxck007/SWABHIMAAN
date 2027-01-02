import { useRouter } from 'expo-router';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { recordReviewCoveredContact } from '../billing/review-ledger';
import type { Entitlements } from '../billing/entitlements';
import { applyBridgeAcknowledgement, validAckIds } from '../market/bridge-ack';
import type { BuyerBid } from '../market/buyer-data';
import { clearPendingBuyerBidActions, clearPendingBuyerBids, getGrowerOrigin, GROWER_ORIGIN, isTrustedGrowerMessage, loadBuyerBidsSnapshot,
  loadPendingBuyerBidActions, loadPendingBuyerBids, resolveGrowerEntryUrl, saveBuyerBidsSnapshot, saveGrowerBidStatuses, saveGrowerListings,
  type SyncedGrowerBidStatus, type SyncedGrowerListing } from '../market/grower-sync';
import { useMarketJourney } from '../market/state';
import { languageFonts } from '../onboarding/copy';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { DashboardSkeleton } from '../ui/Skeleton';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { radius, size, space, type, type ThemeColors } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import type { ChromeActions, WorkspaceChrome, WorkspaceTab } from './chrome';
import { workspaceCopy } from './copy';

type Message = Record<string, unknown>;
const whole = (value: unknown, most: number): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= most;
const tabs: WorkspaceTab[] = ['dashboard', 'market', 'bids'];

// The offline review build swaps in its own address (scripts/android-review/prepare.py).
const nativeGrowerOrigin = GROWER_ORIGIN;

/** The Grower's own page. The shell around it is the app's; this page only fills the middle, and comes to the front while one of its dialogs is open. */
export function GrowerFrame({ postRef, active, visible, buyerMounted, phoneConfirmed, top, bottom, room, decision, publish, onSlide, onMessage, onOpenProfile, onFocusSearch }: {
  /** The Buyer side sends its offers through this. */ postRef: RefObject<((message: Message) => void) | null>;
  active: boolean; visible: boolean; buyerMounted: boolean; phoneConfirmed: boolean;
  top: number; bottom: number; room: number; decision: Entitlements;
  publish: (chrome: WorkspaceChrome, actions: ChromeActions) => void; onSlide: (offset: number) => void;
  onMessage: (message: Message) => void; onOpenProfile: () => void; onFocusSearch: () => void;
}) {
  const styles = useThemedStyles(createStyles), { scheme } = useTheme(), router = useRouter();
  const { locale, role, setLocale } = useOnboardingPreferences(), { journey, dispatch } = useMarketJourney('grower');
  const copy = workspaceCopy[locale], fonts = languageFonts(locale), reduced = useReducedMotion();
  const iframe = useRef<HTMLIFrameElement | null>(null), webView = useRef<WebView | null>(null);
  const source = useRef(resolveGrowerEntryUrl(locale, scheme));
  const [attempt, setAttempt] = useState(0), [loaded, setLoaded] = useState(false), [failed, setFailed] = useState(false);
  const [appliedTheme, setAppliedTheme] = useState(''), [themed, setThemed] = useState(false), [placed, setPlaced] = useState(false);
  const [tab, setTab] = useState<WorkspaceTab>('dashboard'), [query, setQuery] = useState('');
  const [status, setStatus] = useState({ bids: 0, unread: 0, depth: 0, layer: false });

  const post = useCallback((message: Message) => {
    if (Platform.OS === 'web') {
      const origin = getGrowerOrigin();
      if (origin) iframe.current?.contentWindow?.postMessage(message, origin);
    } else webView.current?.injectJavaScript(`window.postMessage(${JSON.stringify(message)}, window.location.origin);true;`);
  }, []);
  useEffect(() => { postRef.current = post; return () => { postRef.current = null; }; }, [post, postRef]);

  // A page that never answers is a failure only once the person is waiting for it.
  useEffect(() => {
    if (loaded || failed || !active) return;
    const timer = setTimeout(() => setFailed(true), 10000);
    return () => clearTimeout(timer);
  }, [attempt, loaded, failed, active]);
  const retry = () => {
    source.current = resolveGrowerEntryUrl(locale, scheme);
    setLoaded(false); setThemed(false); setPlaced(false); setAppliedTheme(''); setFailed(false); setAttempt(n => n + 1);
  };

  // The app owns the appearance. It is sent until the page says it is showing it, and the page stays covered until the first answer.
  useEffect(() => {
    if (!loaded || appliedTheme === scheme) return;
    let left = 8;
    const send = () => { post({ type: 'agriconnect:theme', theme: scheme }); if (--left <= 0) { clearInterval(timer); setThemed(true); } };
    const timer = setInterval(send, 400);
    send();
    return () => clearInterval(timer);
  }, [loaded, appliedTheme, scheme, post]);
  useEffect(() => { if (loaded) post({ type: 'agriconnect:locale', locale }); }, [loaded, locale, post]);
  useEffect(() => {
    if (loaded) post({ type: 'agriconnect:shell', top, bottom, room, query, active });
  }, [loaded, top, bottom, room, query, active, post]);

  const verified = journey.businessVerified, identity = journey.aadhaarIdentityConfirmed === true, profile = journey.businessProfile;
  const name = journey.accountName?.trim() || profile?.name.trim(), city = profile?.location.address.city?.trim();
  useEffect(() => {
    if (!loaded) return;
    post({ type: 'agriconnect:profile-progress', phoneConfirmed, businessVerified: verified, identityVerified: identity, bothWorkspaces: role === 'both' });
    if (name || city) post({ type: 'agriconnect:profile-sync', farmName: name, location: city });
  }, [loaded, phoneConfirmed, verified, identity, role, name, city, post]);
  // One pass for the whole account. Coins are not charged on this side: that is a commercial decision still to be made.
  const way = decision.way === 'ticket' || decision.way === 'membership' ? decision.way : 'none';
  useEffect(() => { if (loaded) post({ type: 'agriconnect:contact-access', way }); }, [loaded, way, post]);
  const flush = useCallback(async () => {
    if (buyerMounted) return; // The Buyer side sends its own offers.
    const [bids, actions] = await Promise.all([loadPendingBuyerBids(), loadPendingBuyerBidActions()]);
    if (bids.length) post({ type: 'agriconnect:buyer-bids', bids });
    if (actions.length) post({ type: 'agriconnect:buyer-bid-actions', actions });
  }, [buyerMounted, post]);
  useEffect(() => { if (loaded) void flush(); }, [loaded, flush]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') setAppliedTheme(''); });
    return () => subscription.remove();
  }, []);

  const handle = (data: Message | null | undefined) => {
    if (!data || typeof data !== 'object') return;
    switch (data.type) {
      case 'agriconnect:locale-ready': // The page has just started, or started again.
        setLoaded(false); setAppliedTheme(''); setFailed(false); setTimeout(() => setLoaded(true), 0); break;
      case 'agriconnect:theme-applied':
        if (data.theme === 'light' || data.theme === 'dark') { setAppliedTheme(data.theme); if (data.theme === scheme) setThemed(true); }
        break;
      case 'agriconnect:back-depth': if (whole(data.depth, 8)) { const depth = data.depth; setStatus(old => ({ ...old, depth })); } break;
      case 'agriconnect:shell-state': {
        const slot = data.tab === 'stock' ? 'market' : data.tab;
        if (tabs.includes(slot as WorkspaceTab)) setTab(slot as WorkspaceTab);
        if (data.placed === true) setPlaced(true);
        if (whole(data.bids, 9999) && whole(data.unread, 9999) && typeof data.layer === 'boolean') {
          const { bids, unread, layer } = data as { bids: number; unread: number; layer: boolean };
          setStatus(old => ({ ...old, bids, unread, layer }));
        }
        break;
      }
      case 'agriconnect:shell-slide': if (active && typeof data.offset === 'number' && Number.isFinite(data.offset)) onSlide(Math.max(0, Math.min(data.offset, room))); break;
      case 'agriconnect:locale-change': if (data.locale === 'en' || data.locale === 'ta' || data.locale === 'hi') setLocale(data.locale); break;
      case 'open-profile': if (active) onOpenProfile(); break;
      case 'agriconnect:continue-profile':
        if (!phoneConfirmed || !active || journey.step !== 'browse') break;
        if (!verified) { dispatch({ type: 'beginProfileVerification' }); router.push('/setup/business'); }
        else if (!identity) { dispatch({ type: 'beginIdentityVerification', flow: 'combined' }); router.push('/setup/aadhaar'); }
        break;
      case 'agriconnect:contact-opened': {
        // Sent only after the page accepted the deal, so a failed accept never costs the pass.
        if (typeof data.id !== 'string' || !data.id || data.id.length > 80 || way === 'none') break;
        const bidId = 'grower:' + data.id;
        if (journey.openedContacts?.[bidId]) break;
        if (way === 'membership') recordReviewCoveredContact(role, bidId);
        dispatch({ type: 'openContact', bidId, with: way, at: new Date().toISOString() });
        break;
      }
    }
    if (buyerMounted) { onMessage(data); return; }
    if (data.type === 'agriconnect:sync' && Array.isArray(data.listings)) {
      void saveGrowerListings(data.listings as SyncedGrowerListing[]);
      if (Array.isArray(data.bids)) void saveGrowerBidStatuses(data.bids as SyncedGrowerBidStatus[]);
    }
    if (data.type === 'agriconnect:buyer-bids-ack' || data.type === 'agriconnect:buyer-bid-actions-ack') {
      // No Buyer page is open: settle its saved copy before removing queued IDs.
      const kind = data.type === 'agriconnect:buyer-bids-ack' ? 'submission' : 'action', accepted = validAckIds(data.ids), rejected = validAckIds(data.rejectedIds);
      void (async () => {
        const prior = await loadBuyerBidsSnapshot<BuyerBid>(), next = applyBridgeAcknowledgement(prior, kind, accepted, rejected);
        if (next.some((item, i) => item !== prior[i])) await saveBuyerBidsSnapshot(next);
        await (kind === 'submission' ? clearPendingBuyerBids : clearPendingBuyerBidActions)([...accepted, ...rejected]);
      })();
    }
  };
  const latest = useRef(handle);
  latest.current = handle;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMessage = (event: MessageEvent) => { if (isTrustedGrowerMessage(event, iframe.current?.contentWindow ?? null)) latest.current(event.data as Message); };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const go = (next: WorkspaceTab) => { setTab(next); post({ type: 'agriconnect:navigate', tab: next === 'market' ? 'stock' : next }); };
  // Runs after every render on purpose: the shell compares and redraws only what changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => publish(
    { tab, hidden: false, depth: status.depth, bids: status.bids, unread: status.unread, search: tab === 'dashboard' ? 'button' : tab === 'market' ? 'field' : 'none', query },
    { tab: go, bell: () => post({ type: 'agriconnect:open-notifications' }), search: () => { setQuery(''); go('market'); onFocusSearch(); }, query: setQuery,
      back: () => { if (!status.depth) return false; post({ type: 'agriconnect:back' }); return true; } }));

  const shown = loaded && themed && placed;
  return <View testID="grower-dashboard" pointerEvents={visible ? 'auto' : 'none'} aria-hidden={!visible} accessibilityElementsHidden={!visible}
    importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'} style={[StyleSheet.absoluteFill, !visible && styles.away, visible && status.layer && styles.front]}>
    {active && !shown && <View style={[styles.cover, { paddingTop: top + space.base, paddingBottom: bottom }]} testID="grower-load-state" accessibilityLiveRegion="polite">
      {failed ? <View style={styles.failure}>
        <Text accessibilityRole="alert" style={[styles.message, { fontFamily: fonts.regular }]}>{copy.failure}</Text>
        <Pressable accessibilityRole="button" testID="grower-retry" onPress={retry} style={({ pressed }) => [styles.retry, pressed && { opacity: .82 }]}>
          <Text style={[styles.retryLabel, { fontFamily: fonts.strong }]}>{copy.retry}</Text></Pressable>
      </View> : <View testID="grower-skeleton" accessible accessibilityLabel={copy.loading} accessibilityState={{ busy: true }} style={styles.skeleton}><DashboardSkeleton header={false} /></View>}
    </View>}
    {Platform.OS === 'web' ? <iframe key={attempt} ref={iframe} src={source.current} title="SWABHIMAAN Grower Dashboard" aria-label={copy.frame} tabIndex={visible && shown ? 0 : -1}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none', display: 'block', backgroundColor: 'transparent', colorScheme: scheme,
        visibility: visible ? 'visible' : 'hidden', opacity: shown ? 1 : 0, transition: reduced ? 'none' : 'opacity 180ms ease-out' }} />
      : <WebView key={attempt} ref={webView} source={{ uri: source.current }} style={[styles.webView, { opacity: shown ? 1 : 0 }]}
        onShouldStartLoadWithRequest={request => { try { return new URL(request.url).origin === nativeGrowerOrigin; } catch { return false; } }}
        onError={() => setFailed(true)} onHttpError={() => setFailed(true)}
        onMessage={event => {
          try {
            // A navigated or unrelated document cannot change anything in the app.
            if (!nativeGrowerOrigin || new URL(event.nativeEvent.url).origin !== nativeGrowerOrigin) return;
            latest.current(JSON.parse(event.nativeEvent.data) as Message);
          } catch { /* Not one of our messages. */ }
        }} />}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  away: { opacity: 0, zIndex: -1 }, front: { zIndex: 10 },
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.canvas, paddingHorizontal: space.base, zIndex: 1 },
  skeleton: { flex: 1, overflow: 'hidden' },
  failure: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  message: { ...type.body, color: colors.text, textAlign: 'center', maxWidth: 320 },
  retry: { minHeight: size.touch, paddingHorizontal: space.xl, paddingVertical: space.sm, borderRadius: radius.control, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
  retryLabel: { ...type.button, color: colors.onPrimary },
  webView: { flex: 1, backgroundColor: 'transparent' },
});
