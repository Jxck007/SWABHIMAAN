import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

const tearDistance = 72;
const perforations = Array.from({ length: 22 }, (_, i) => i);
const paper = '#FFF9EA';
const ink = '#143624';
const forest = '#164A31';
const moss = '#4D6250';
const lime = '#C6E94D';

export type FreeContactTicketCopy = {
  eyebrow: string; title: string; body: string; drag: string; confirm: string;
  cancel: string; pending: string; failed: string; uncertain: string;
};

export type FreeUnlockResult = 'confirmed' | 'rejectedBeforeRedemption' | 'unknown';

type Props = {
  copy: FreeContactTicketCopy;
  reduceMotion: boolean;
  onCancel: () => void;
  /** Only a validated receipt for this account and contact may return confirmed. */
  confirmFreeUnlock: () => Promise<FreeUnlockResult>;
};

/**
 * Mounted only for an eligible first unlock with a confirmation adapter.
 * This component never mutates entitlements or reads/displays contact details.
 */
export function FreeContactTicket({ copy, reduceMotion, onCancel, confirmFreeUnlock }: Props) {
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
    else Animated.spring(progress, { toValue: 0, speed: 22, bounciness: 4, useNativeDriver: true }).start();
  }

  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    setStatus('sending');
    if (latest.current.reduceMotion) progress.setValue(tearDistance * 2);
    else {
      drop.current = Animated.timing(progress, {
        toValue: tearDistance * 2, duration: 250, easing: Easing.in(Easing.quad), useNativeDriver: true,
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
  // PanResponder uses native touch events. On web stop browser panning on the
  // decorative stub only, so the keyboard/button and the rest of the page work normally.
  const webTouch: (ViewStyle & { touchAction: 'none'; userSelect: 'none' }) | undefined =
    Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none' } : undefined;

  return (
    <Modal visible transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={cancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal testID="free-contact-ticket">
          <View style={styles.paper}>
            <Text style={styles.eyebrow}>{copy.eyebrow}</Text>
            <Text style={styles.title} accessibilityRole="header">{copy.title}</Text>
            <Text style={styles.body}>{copy.body}</Text>
          </View>
          <View {...pan.panHandlers} style={[styles.stubTarget, webTouch]} testID="free-contact-tear-handle" accessible={false} importantForAccessibility="no-hide-descendants">
            <Animated.View pointerEvents="none" style={[styles.stub, {
              opacity: progress.interpolate({ inputRange: [0, 72, 144], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: progress },
                { rotate: progress.interpolate({ inputRange: [0, 72, 144], outputRange: ['0deg', '3deg', '10deg'] }) },
              ],
            }]}>
              <View style={styles.perforations} aria-hidden>
                {perforations.map(i => {
                  const from = 10 + 56 * (i / perforations.length);
                  return <Animated.View key={i} style={[styles.dot, { opacity: progress.interpolate({
                    inputRange: [from, from + 5], outputRange: [1, 0.22], extrapolate: 'clamp',
                  }) }]} />;
                })}
              </View>
              <Text style={styles.stubText} aria-hidden>{copy.drag} ↓</Text>
            </Animated.View>
          </View>
          {(status === 'failed' || status === 'unknown') &&
            <Text accessibilityRole="alert" style={styles.failure}>{status === 'failed' ? copy.failed : copy.uncertain}</Text>}
          <Pressable
            accessibilityRole="button" accessibilityState={{ disabled: confirmDisabled, busy }}
            disabled={confirmDisabled} onPress={() => { void submit(); }}
            testID="free-contact-confirm"
            style={[styles.confirm, confirmDisabled && styles.disabled]}
          >
            <Text style={styles.confirmText}>{busy ? copy.pending : copy.confirm}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }} onPress={cancel} style={styles.close}>
            <Text style={styles.closeText}>{copy.cancel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(15,43,29,0.63)', padding: 16 },
  sheet: { width: '100%', maxWidth: 380, backgroundColor: '#FFFEF7', padding: 18, borderRadius: 24, borderWidth: 1, borderColor: '#DAE1BB' },
  paper: { backgroundColor: paper, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 18, borderWidth: 1, borderColor: '#E6D8AA', borderBottomWidth: 0 },
  eyebrow: { color: moss, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  title: { color: ink, fontSize: 26, fontWeight: '800', marginVertical: 5 },
  body: { color: moss, fontSize: 14, lineHeight: 21 },
  stubTarget: { height: 60, overflow: 'visible', zIndex: 1 },
  stub: { minHeight: 60, justifyContent: 'center', backgroundColor: lime, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, paddingHorizontal: 4 },
  perforations: { flexDirection: 'row', justifyContent: 'space-between', position: 'absolute', top: -2, left: 12, right: 12 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#79964A' },
  stubText: { color: ink, textAlign: 'center', fontSize: 15, fontWeight: '800', paddingVertical: 10 },
  confirm: { minHeight: 48, borderRadius: 13, backgroundColor: forest, marginTop: 14, justifyContent: 'center', paddingHorizontal: 12 },
  confirmText: { color: '#FFFFFF', textAlign: 'center', fontWeight: '800' },
  disabled: { opacity: 0.6 },
  close: { minHeight: 44, justifyContent: 'center' },
  closeText: { color: moss, textAlign: 'center', fontWeight: '700' },
  failure: { color: '#8E3221', marginTop: 12, fontWeight: '700' },
});
