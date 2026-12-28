import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, PanResponder, Platform, Pressable, StyleSheet, Text, View, type ImageSourcePropType, type ViewStyle } from 'react-native';

const tearDistance = 72;
const fibres = Array.from({ length: 14 }, (_, i) => i);
const barWidths = [2,1,3,1,2,1,1,3,2,1,3,1,2,2,1,3,1,2,1,3,1,2,1,3];
const paper = '#FCFCFA';
const ink = '#202621';
const muted = '#565E57';
const seam = '#D9DDD8';
const nativeDriver = Platform.OS !== 'web';

export type FreeContactTicketCopy = {
  eyebrow: string; title: string; body: string; drag: string; confirm: string;
  cancel: string; pending: string; failed: string; uncertain: string;
};

export type FreeUnlockResult = 'confirmed' | 'rejectedBeforeRedemption' | 'unknown';

type Props = {
  copy: FreeContactTicketCopy;
  artwork?: ImageSourcePropType;
  surroundColor: string;
  reduceMotion: boolean;
  onCancel: () => void;
  /** Only a validated receipt for this account and contact may return confirmed. */
  confirmFreeUnlock: () => Promise<FreeUnlockResult>;
};

/**
 * Mounted only for an eligible first unlock with a confirmation adapter.
 * This component never mutates entitlements or reads/displays contact details.
 */
export function FreeContactTicket({ copy, artwork, surroundColor, reduceMotion, onCancel, confirmFreeUnlock }: Props) {
  const progress = useRef(new Animated.Value(0)).current;
  const submitting = useRef(false);
  const mounted = useRef(true);
  const drop = useRef<Animated.CompositeAnimation | null>(null);
  const [status, setStatus] = useState<'ready' | 'sending' | 'failed' | 'confirmed' | 'unknown'>('ready');

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; drop.current?.stop(); };
  }, []);

  const latest = useRef({ confirmFreeUnlock, reduceMotion });
  latest.current = { confirmFreeUnlock, reduceMotion };

  function settleBack() {
    if (latest.current.reduceMotion) progress.setValue(0);
    else Animated.spring(progress, { toValue: 0, speed: 22, bounciness: 4, useNativeDriver: nativeDriver }).start();
  }

  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    setStatus('sending');
    if (latest.current.reduceMotion) progress.setValue(tearDistance * 2);
    else {
      drop.current = Animated.timing(progress, {
        toValue: tearDistance * 2, duration: 250, easing: Easing.in(Easing.quad), useNativeDriver: nativeDriver,
      });
      drop.current.start();
    }
    let result: FreeUnlockResult = 'unknown';
    try { result = await latest.current.confirmFreeUnlock(); } catch { /* leave contact locked */ }
    if (!mounted.current) return;
    if (result === 'confirmed') setStatus('confirmed');
    else if (result === 'rejectedBeforeRedemption') {
      submitting.current = false;
      drop.current?.stop();
      settleBack();
      setStatus('failed');
    } else setStatus('unknown');
  }

  // Stable responder throughout a drag; current callbacks and motion preference
  // are read at release instead of trusting values captured on mount.
  const submitRef = useRef(submit);
  submitRef.current = submit;
  const settleRef = useRef(settleBack);
  settleRef.current = settleBack;
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, state) =>
      !submitting.current && state.dy > 6 && state.dy > Math.abs(state.dx),
    onPanResponderMove: (_, { dy }) => {
      if (!submitting.current && !latest.current.reduceMotion) progress.setValue(Math.min(tearDistance, Math.max(0, dy)));
    },
    onPanResponderRelease: (_, { dy, dx }) => {
      if (dy >= tearDistance && dy > Math.abs(dx)) void submitRef.current();
      else settleRef.current();
    },
    onPanResponderTerminate: () => settleRef.current(),
    onPanResponderTerminationRequest: () => true,
  }), [progress]);

  const busy = status === 'sending' || status === 'confirmed';
  const confirmDisabled = busy || status === 'unknown';
  const cancel = () => { if (!submitting.current || status === 'unknown') onCancel(); };
  // A host supplies the backdrop. This is only the ticket, not a dialog or sheet.
  const webTouch: (ViewStyle & { touchAction: 'none'; userSelect: 'none' }) | undefined =
    Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none' } : undefined;
  const message = status === 'failed' ? copy.failed : status === 'unknown' ? copy.uncertain : null;

  return (
    <View style={styles.ticket} testID="free-contact-ticket">
      <View style={styles.body}>
        <View style={styles.artwork}>
          {artwork && <Image source={artwork} resizeMode="cover" style={styles.photo} accessible={false} />}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={copy.cancel} disabled={busy}
          accessibilityState={{ disabled: busy }} onPress={cancel} style={styles.dismiss}>
          <Text style={styles.dismissText} aria-hidden>×</Text>
        </Pressable>
        <View style={styles.copy}>
          <Text style={styles.eyebrow}>{copy.eyebrow}</Text>
          <Text style={styles.title} accessibilityRole="header">{copy.title}</Text>
          <Text style={styles.bodyText}>{copy.body}</Text>
          {message && <Text accessibilityRole="alert" style={styles.failure}>{message}</Text>}
          {busy && <Text accessibilityLiveRegion="polite" style={styles.bodyText}>{copy.pending}</Text>}
        </View>
      </View>
      <View pointerEvents="none" style={styles.seam} aria-hidden>
        {fibres.map(i => {
          const snap = 18 + i * 3.1;
          return <View key={i} style={[styles.hole, { backgroundColor: surroundColor }]}>
            <Animated.View style={[styles.fibre, {
              opacity: progress.interpolate({ inputRange: [0, 4, snap, snap + 5], outputRange: [0, 1, 0.85, 0], extrapolate: 'clamp' }),
              transform: [{ scaleY: progress.interpolate({ inputRange: [0, snap], outputRange: [0, 3.5], extrapolate: 'clamp' }) }],
            }]} />
          </View>;
        })}
        <View style={[styles.notch, styles.notchLeft, { backgroundColor: surroundColor }]} />
        <View style={[styles.notch, styles.notchRight, { backgroundColor: surroundColor }]} />
      </View>
      <View {...pan.panHandlers} style={[styles.stubTarget, webTouch]} testID="free-contact-tear-handle">
        <Animated.View style={[styles.stub, {
          opacity: progress.interpolate({ inputRange: [0, tearDistance, tearDistance * 2], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: progress },
            { rotate: progress.interpolate({ inputRange: [0, tearDistance, tearDistance * 2], outputRange: ['0deg', '4deg', '12deg'] }) },
          ],
        }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={copy.confirm} accessibilityState={{ disabled: confirmDisabled, busy }}
            disabled={confirmDisabled} onPress={() => { void submit(); }} testID="free-contact-confirm" style={styles.stubSurface}>
            <View style={styles.stubDetails}>
              <Text style={styles.admit}>Admit one</Text>
              <Text style={styles.bodyText}>{copy.drag} ↓</Text>
            </View>
            <View style={styles.barcode} aria-hidden importantForAccessibility="no-hide-descendants">
              {barWidths.map((width, i) => <View key={i} style={[styles.bar, { width }]} />)}
            </View>
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: { width: '100%', maxWidth: 342, position: 'relative' },
  body: { backgroundColor: paper, borderTopLeftRadius: 14, borderTopRightRadius: 14, borderColor: seam, borderWidth: 1, borderBottomWidth: 0, position: 'relative' },
  artwork: { margin: 8, borderRadius: 8, overflow: 'hidden', aspectRatio: 1.88, backgroundColor: '#E3E9D9' },
  photo: { width: '100%', height: '100%' },
  dismiss: { position: 'absolute', right: 13, top: 13, minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  dismissText: { backgroundColor: paper, color: ink, width: 31, height: 31, borderRadius: 16, fontSize: 24,
    lineHeight: 29, textAlign: 'center', fontWeight: '400' },
  copy: { paddingHorizontal: 17, paddingTop: 6, paddingBottom: 20, gap: 4 },
  eyebrow: { color: muted, fontSize: 10, fontWeight: '700', letterSpacing: 1.1 },
  title: { color: ink, fontSize: 23, fontWeight: '800' },
  bodyText: { color: muted, fontSize: 13, lineHeight: 18 },
  stubTarget: { minHeight: 72, overflow: 'visible', zIndex: 1 },
  stub: { minHeight: 72, backgroundColor: paper, borderColor: seam, borderWidth: 1, borderTopWidth: 0,
    borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  stubSurface: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 17, paddingVertical: 12 },
  stubDetails: { flexShrink: 1, gap: 2 },
  admit: { color: ink, fontSize: 17, fontWeight: '800' },
  barcode: { flexDirection: 'row', alignItems: 'center', gap: 1, flexShrink: 0 },
  bar: { height: 24, backgroundColor: ink },
  seam: { position: 'relative', height: 6, marginTop: -3, marginBottom: -3, paddingHorizontal: 15, justifyContent: 'space-between',
    flexDirection: 'row', alignItems: 'center', zIndex: 2, borderTopWidth: 1, borderStyle: 'dashed', borderColor: seam },
  hole: { width: 4, height: 4, borderRadius: 2 },
  fibre: { position: 'absolute', top: 5, left: 1, width: 1.5, height: 6, backgroundColor: '#D8DAD3' },
  notch: { position: 'absolute', width: 14, height: 14, borderRadius: 7, top: -5 },
  notchLeft: { left: -7 },
  notchRight: { right: -7 },
  failure: { color: '#8E3221', marginTop: 4, fontWeight: '700' },
});
