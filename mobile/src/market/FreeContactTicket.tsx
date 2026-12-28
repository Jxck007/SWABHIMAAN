import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, PanResponder, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType, type ViewStyle } from 'react-native';

const tearDistance = 72;
const fibres = Array.from({ length: 11 }, (_, i) => i);
const barWidths = [2,1,3,1,2,1,1,3,2,1,3,1,2,2,1,3,1,2,1,3,1,2,1,3];
const paper = '#F7F7F5';
const ink = '#121412';
const muted = '#595B59';
const leftPaper = require('../../assets/market/contact-ticket-body.png');
const rightPaper = require('../../assets/market/contact-ticket-stub.png');
const nativeDriver = Platform.OS !== 'web';

export type FreeContactTicketCopy = {
  eyebrow: string; title: string; body: string; drag: string; confirm: string;
  cancel: string; pending: string; failed: string; uncertain: string;
};

export type FreeUnlockResult = 'confirmed' | 'rejectedBeforeRedemption' | 'unknown';

type Props = {
  copy: FreeContactTicketCopy;
  artwork?: ImageSourcePropType;
  surroundColor?: string;
  reduceMotion: boolean;
  onCancel: () => void;
  /** Only a validated receipt for this account and contact may return confirmed. */
  confirmFreeUnlock: () => Promise<FreeUnlockResult>;
};

/**
 * Mounted only for an eligible first unlock with a confirmation adapter.
 * This component never mutates entitlements or reads/displays contact details.
 */
export function FreeContactTicket({ copy, artwork, reduceMotion, onCancel, confirmFreeUnlock }: Props) {
  const { width } = useWindowDimensions();
  const w = Math.min(460, width - 40);
  const scale = w / 460;
  const h = 250 * scale;
  const bodyWidth = 310 * scale;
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
    <View style={styles.surface}>
      <View style={[styles.ticket, (status === 'ready' || status === 'failed') && styles.shadow, { width: w, height: h }]} testID="free-contact-ticket">
        <Animated.View style={[styles.body, { width: bodyWidth, height: h, transform: [{ translateX: progress.interpolate({
          inputRange: [0, tearDistance, tearDistance * 2], outputRange: [0, 0, 75 * scale],
        }) }] }]}>
          <Image source={leftPaper} style={styles.paper} resizeMode="stretch" accessible={false} />
          <View style={[styles.artwork, { left: 8 * scale, top: 8 * scale, width: bodyWidth - 16 * scale, height: h * .78 - 16 * scale }]}>
            {artwork && <Image source={artwork} resizeMode="cover" style={styles.photo} accessible={false} />}
          </View>
          <View style={[styles.caption, { top: h * .78, paddingHorizontal: 18 * scale }]}>
            <Text style={[styles.title, { fontSize: 19 * scale }]} accessibilityRole="header">{copy.title}</Text>
            <Text style={[styles.edition, { fontSize: 12 * scale }]} aria-hidden>01</Text>
          </View>
        </Animated.View>
        <View {...pan.panHandlers} style={[styles.stubTarget, webTouch, { left: bodyWidth, width: w - bodyWidth, height: h }]} testID="free-contact-tear-handle">
          <Animated.View style={[styles.stub, {
            opacity: progress.interpolate({ inputRange: [0, tearDistance, tearDistance * 2], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, tearDistance, tearDistance * 2], outputRange: [0, 2, 16] }) },
              { translateY: progress.interpolate({ inputRange: [0, tearDistance, tearDistance * 2], outputRange: [0, 7, 126] }) },
              { rotate: progress.interpolate({ inputRange: [0, tearDistance, tearDistance * 2], outputRange: ['0deg', '18deg', '52deg'] }) },
            ],
          }]}>
            <Image source={rightPaper} style={styles.paper} resizeMode="stretch" accessible={false} />
            <Pressable accessibilityRole="button" accessibilityLabel={copy.confirm} accessibilityHint={copy.body}
              accessibilityState={{ disabled: confirmDisabled, busy }} disabled={confirmDisabled} onPress={() => { void submit(); }}
              testID="free-contact-confirm" style={[styles.stubSurface, { paddingHorizontal: 17 * scale, paddingTop: 21 * scale, paddingBottom: 16 * scale }]}>
              <View style={styles.stubDetails}>
                <Text style={[styles.admit, { fontSize: 17 * scale }]}>Admit one</Text>
                <Text style={[styles.stubCopy, { fontSize: 12 * scale, lineHeight: 17 * scale }]}>First contact</Text>
                <Text style={[styles.stubCopy, { fontSize: 12 * scale, lineHeight: 17 * scale }]}>{copy.drag} ↓</Text>
              </View>
              <View aria-hidden importantForAccessibility="no-hide-descendants">
                <View style={[styles.barcode, { gap: scale }]}>
                  {barWidths.map((bar, i) => <View key={i} style={[styles.bar, { width: bar * scale, height: 29 * scale }]} />)}
                </View>
                <Text style={[styles.serial, { fontSize: 8.7 * scale }]}>0 0 0 0 0 1</Text>
              </View>
            </Pressable>
          </Animated.View>
        </View>
        <View pointerEvents="none" style={[styles.seam, { top: 15 * scale, bottom: 15 * scale, left: bodyWidth - 1 }]} aria-hidden>
          {fibres.map(i => {
            const snap = 13 + i * 5.05;
            return <Animated.View key={i} style={[styles.fibre, {
              opacity: progress.interpolate({ inputRange: [0, 5, snap, snap + 5], outputRange: [0, 1, 0.72, 0], extrapolate: 'clamp' }),
              transform: [
                { scaleX: progress.interpolate({ inputRange: [0, snap], outputRange: [0, 4.2], extrapolate: 'clamp' }) },
                { translateY: progress.interpolate({ inputRange: [0, snap], outputRange: [0, 3.5], extrapolate: 'clamp' }) },
              ],
            }]} />;
          })}
        </View>
      </View>
      {message && <Text accessibilityRole="alert" style={styles.failure}>{message}</Text>}
      {busy && <Text accessibilityLiveRegion="polite" style={styles.status}>{copy.pending}</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel={copy.cancel} disabled={busy} accessibilityState={{ disabled: busy }}
        onPress={cancel} style={styles.dismiss}><Text style={styles.dismissText}>{copy.cancel}</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { width: '100%', alignItems: 'center' },
  ticket: { position: 'relative', transform: [{ rotate: '3deg' }], borderRadius: 12 },
  shadow: { boxShadow: '0 2px 2px rgba(0,0,0,.10), 0 14px 18px rgba(0,0,0,.12)' },
  body: { position: 'absolute', left: 0, top: 0 },
  paper: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%' },
  artwork: { position: 'absolute', borderRadius: 6, overflow: 'hidden', backgroundColor: paper },
  photo: { width: '100%', height: '100%' },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'space-between' },
  title: { color: ink, fontWeight: '700', flexShrink: 1 },
  edition: { color: muted },
  stubTarget: { position: 'absolute', top: 0, overflow: 'visible', zIndex: 1 },
  stub: { flex: 1, transformOrigin: '0% 100%' },
  stubSurface: { flex: 1, justifyContent: 'space-between' },
  stubDetails: { gap: 1 },
  admit: { color: ink, fontWeight: '700', marginBottom: 3 },
  stubCopy: { color: muted },
  barcode: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  bar: { backgroundColor: ink },
  serial: { marginTop: 3, color: muted, textAlign: 'left', letterSpacing: 1 },
  seam: { position: 'absolute', width: 10, justifyContent: 'space-around', zIndex: 2 },
  fibre: { width: 4, height: 1, backgroundColor: '#E6E5DF', transformOrigin: '0% 50%' },
  dismiss: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, marginTop: 18 },
  dismissText: { color: muted, fontSize: 13 },
  status: { color: muted, marginTop: 10, fontSize: 13 },
  failure: { color: '#8E3221', marginTop: 16, paddingHorizontal: 20, textAlign: 'center', fontWeight: '700' },
});
