import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { colors, radius, space, type } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import { languageFonts, type Locale } from '../onboarding/copy';
import { editOtp, OTP_LENGTH } from './format';

export const OTP_SYMBOL_MS = 1500;

const danger = '#9D2F26';
const dangerSoft = '#FBEDE9';
const settle = Easing.out(Easing.cubic);
const indices = Array.from({ length: OTP_LENGTH }, (_, index) => index);

type Props = TextInputProps & {
  label: string;
  locale: Locale;
  focused: boolean;
  rejected?: boolean;
  rejectionFeedback?: 'symbol' | 'message' | null;
  verified?: boolean;
  verifiedLabel: string;
  retryLabel: string;
  error?: string;
  fieldId: string;
  value: string;
};

/** The slots are decorative. One actual text field handles selection, paste and autofill. */
export const CodeSlots = forwardRef<TextInput, Props>(function CodeSlots(
  { label, locale, focused, rejected = false, rejectionFeedback = null, verified = false, verifiedLabel, retryLabel, error, fieldId, value, ...props }, ref,
) {
  const fonts = languageFonts(locale);
  const reduced = useReducedMotion();
  const before = useRef(value);
  const width = useRef(0);
  const node = useRef<TextInput>(null);
  const latestValue = useRef(value);
  latestValue.current = value;
  useEffect(() => {
    if (Platform.OS !== 'web' || verified) return;
    const input = node.current as unknown as HTMLInputElement | null;
    if (!input) return;
    let started = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => { started = performance.now(); };
    const end = (event: MouseEvent) => {
      if (performance.now() - started > 420 || !latestValue.current || event.detail > 1 || input.disabled) return;
      const rect = input.getBoundingClientRect();
      const slot = Math.min(latestValue.current.length, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * OTP_LENGTH)));
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.activeElement !== input) return;
        const end = Math.min(latestValue.current.length, slot + 1);
        selectedRange.current = {start:slot,end};
        input.setSelectionRange(slot, end);
        setCursor(slot);
      }, 0);
    };
    input.addEventListener('pointerdown', start);
    input.addEventListener('click', end);
    return () => {
      clearTimeout(timer);
      input.removeEventListener('pointerdown', start);
      input.removeEventListener('click', end);
    };
  }, [verified]);

  const [tapSelection, setTapSelection] = useState<{ start: number; end: number }>();
  const [cursor, setCursor] = useState<number | null>(null);
  const restore = useRef<number | null>(null);
  const selectedRange = useRef<{start:number;end:number} | undefined>(undefined);
  useLayoutEffect(() => {
    const slot = restore.current;
    if (slot === null) return;
    restore.current = null;
    if (value[slot] !== ' ') return;
    const selection = {start:slot,end:slot+1};
    selectedRange.current = selection;
    setCursor(slot);
    if (Platform.OS === 'web') {
      const input = node.current as unknown as HTMLInputElement | null;
      input?.setSelectionRange(selection.start, selection.end);
    } else setTapSelection(selection);
  }, [value]);
  const cascade = value.split('').filter((digit, index) => digit !== before.current[index]).length > 1;
  useEffect(() => { before.current = value; }, [value]);
  const active = Math.min(cursor ?? value.length, value.length, OTP_LENGTH - 1);
  const outcome = useSharedValue(0);
  const shake = useSharedValue(0);
  const statusProgress = useSharedValue(0);
  const [finishedTick, setFinishedTick] = useState(false);
  useEffect(() => {
    if (!verified) { setFinishedTick(false); return; }
    const timer = setTimeout(() => setFinishedTick(true), OTP_SYMBOL_MS);
    return () => clearTimeout(timer);
  }, [verified]);
  useEffect(() => {
    shake.value = rejectionFeedback === 'symbol' && !reduced ? withSequence(
      withTiming(-3, { duration: 45 }), withTiming(3, { duration: 55 }),
      withTiming(-2, { duration: 50 }), withTiming(1, { duration: 35 }),
      withTiming(0, { duration: 40 }),
    ) : 0;
  }, [reduced, rejectionFeedback, shake]);
  const feedbackMotion = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const showOutcome = verified || rejectionFeedback !== null;
  // Keep styling consistent through the rejected wash's exit.
  const failure = rejectionFeedback !== null || rejected;
  const showSymbol = verified ? !finishedTick : rejectionFeedback === 'symbol';
  useEffect(() => {
    outcome.value = reduced ? Number(showOutcome) : withTiming(Number(showOutcome), {
      duration: showOutcome ? 230 : 165, easing: settle,
    });
  }, [outcome, reduced, showOutcome]);
  const showStatus = (verified && finishedTick) || rejectionFeedback === 'message';
  useEffect(() => {
    statusProgress.value = reduced ? Number(showStatus) : withTiming(Number(showStatus), { duration: 145, easing: settle });
  }, [reduced, showStatus, statusProgress]);
  const statusMotion = useAnimatedStyle(() => ({ opacity: statusProgress.value,
    transform: [{ translateY: 3 * (1 - statusProgress.value) }] }));
  const wash = useAnimatedStyle(() => ({ opacity: outcome.value }));
  const glyph = useAnimatedStyle(() => ({
    opacity: outcome.value,
    transform: [{ scale: 0.88 + outcome.value * 0.12 }],
  }));
  return (
    <View style={styles.group}>
      <Text nativeID={fieldId + '-label'} style={[styles.label, { fontFamily: fonts.strong }]}>{label}</Text>
      <Animated.View style={[styles.field, feedbackMotion]} onLayout={event => { width.current = event.nativeEvent.layout.width; }}>
        {!verified && <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={styles.row}>
          {indices.map(index => (
            <CodeSlot key={index} digit={value[index]?.trim() || undefined} index={index} cascade={cascade}
              rejected={rejected} active={focused && active === index && !showOutcome}
              reduced={reduced} />
          ))}
        </View>}
        {(showOutcome || rejected) && <Animated.View pointerEvents="none"
          testID={verified ? 'otp-success' : rejectionFeedback ? 'otp-rejection' : undefined}
          style={[styles.outcome, verified && styles.verifiedOutcome, failure && styles.outcomeFailure, wash]}>
          {showSymbol ? <Animated.Text testID={verified ? 'otp-success-tick' : 'otp-rejection-x'}
            aria-hidden importantForAccessibility="no" allowFontScaling={false}
            style={[styles.glyph, failure && styles.glyphFailure, glyph]}>
            {failure ? '×' : '✓'}
          </Animated.Text> : null}
          {rejectionFeedback === 'message' && <Animated.Text testID="otp-retry-warning" accessibilityLiveRegion="polite"
            style={[styles.status, styles.warning, { fontFamily: fonts.strong }, statusMotion]}>{retryLabel}</Animated.Text>}
          {verified && finishedTick && <Animated.Text testID="otp-verified-status" accessibilityLiveRegion="polite"
            style={[styles.status, { fontFamily: fonts.strong }, statusMotion]}>{verifiedLabel}</Animated.Text>}
        </Animated.View>}
        {!verified && <TextInput
          ref={element => { node.current = element; if (typeof ref === 'function') ref(element); else if (ref) ref.current = element; }} {...props} value={value} testID={fieldId} accessibilityLabel={label}
          accessibilityLanguage={locale} accessibilityState={{ disabled: props.editable === false }}
          {...(Platform.OS === 'web' ? { 'aria-invalid': !!error, 'aria-describedby': error ? fieldId + '-error' : undefined } : {})}
          selection={tapSelection}
          onPressIn={event => {
            if (Platform.OS === 'web') return;
            const x = event.nativeEvent.locationX;
            if (!width.current || !Number.isFinite(x) || !value.length) return;
            const slot = Math.min(value.length, Math.max(0, Math.floor(x / width.current * OTP_LENGTH)));
            setCursor(slot);
            setTapSelection({ start: slot, end: Math.min(value.length, slot + 1) });
          }}
          onChangeText={raw => {
            if (raw.length===value.length-1) {
              const adjusted=editOtp(value,raw,selectedRange.current);
              const blank=Array.from(adjusted).findIndex((digit,index)=>digit===' ' && value[index]!==' ');
              if (blank>=0) restore.current=blank;
            }
            setTapSelection(undefined);
            props.onChangeText?.(raw);
          }}
          onKeyPress={event => { setTapSelection(undefined); props.onKeyPress?.(event); }}
          onSelectionChange={event => {
            selectedRange.current = event.nativeEvent.selection;
            setCursor(event.nativeEvent.selection.start);
            props.onSelectionChange?.(event);
          }}
          style={styles.input} caretHidden autoCapitalize="none" autoCorrect={false}
          selectTextOnFocus={false} contextMenuHidden={false} underlineColorAndroid="transparent"
        />}
      </Animated.View>
      {!!error && <Text nativeID={fieldId + '-error'} accessibilityRole="alert" accessibilityLiveRegion="polite"
        style={[styles.error, { fontFamily: fonts.regular }]}>{error}</Text>}
    </View>
  );
});

function CodeSlot({ digit, index, cascade, rejected, active, reduced }: {
  digit?: string; index: number; cascade: boolean; rejected: boolean; active: boolean; reduced: boolean;
}) {
  const [retained, setRetained] = useState(digit);
  const movement = useSharedValue(digit ? 1 : 0);
  const lastMotion = useRef<{ digit?: string; rejected: boolean; reduced: boolean } | null>(null);
  const focus = useSharedValue(0);
  const invalid = useSharedValue(0);
  useEffect(() => {
    const last = lastMotion.current;
    if (last?.digit === digit && last?.rejected === rejected && last?.reduced === reduced) return;
    lastMotion.current = { digit, rejected, reduced };
    if (digit !== undefined) setRetained(digit);
    if (reduced) { movement.value = digit === undefined ? 0 : 1; return; }
    if (digit !== undefined) {
      movement.value = 0;
      // Never delay typed or pasted digits; keep a small coordinated response.
      movement.value = withTiming(1, { duration: cascade ? 100 : 120, easing: settle });
    } else {
      const drain = withTiming(0, { duration: 110, easing: settle });
      movement.value = rejected ? withDelay((OTP_LENGTH - 1 - index) * 20, drain) : drain;
    }
  }, [cascade, digit, index, movement, reduced, rejected]);
  useEffect(() => {
    focus.value = reduced ? Number(active) : withTiming(Number(active), { duration: 130, easing: settle });
    invalid.value = reduced ? Number(rejected) : withTiming(Number(rejected), { duration: 155, easing: settle });
  }, [active, focus, invalid, reduced, rejected]);
  const frame = useAnimatedStyle(() => ({
    borderColor: rejected
      ? interpolateColor(invalid.value, [0, 1], [colors.controlBorder, danger])
      : interpolateColor(focus.value, [0, 1], [colors.controlBorder, '#005b3f']),
    backgroundColor: rejected
      ? interpolateColor(invalid.value, [0, 1], [colors.surface, dangerSoft])
      : interpolateColor(focus.value, [0, 1], [colors.surface, '#e7f7ed']),
  }));
  const ink = useAnimatedStyle(() => ({
    opacity: Math.min(1, movement.value),
    transform: [{ translateY: (1 - movement.value) * (rejected ? -4 : 4) }],
  }));
  return (
    <Animated.View testID="otp-slot" style={[styles.slot, frame, active && styles.active]}>
      {active && digit === undefined && <View style={[styles.caret, rejected && styles.caretFailure]} />}
      <Animated.Text maxFontSizeMultiplier={1.65} style={[styles.digit, ink]}>
        {digit ?? (!reduced ? retained : undefined)}
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  label: { ...type.button, color: '#111e18' },
  field: { position: 'relative', width: '100%', maxWidth: 380 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm, width: '100%' },
  slot: { flex: 1, minWidth: 0, minHeight: 56, borderRadius: radius.control, borderWidth: 1,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden', paddingVertical: space.xs },
  active: { borderWidth: 2 },
  digit: { ...type.button, color: '#111e18', fontSize: 23, lineHeight: 32, fontVariant: ['tabular-nums'] },
  caret: { position: 'absolute', width: 2, height: 20, borderRadius: 1, backgroundColor: '#005b3f' },
  input: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', color: 'transparent', backgroundColor: 'transparent',
    outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'transparent', borderWidth: 0, padding: 0, margin: 0, fontSize: 19 },
  caretFailure: { backgroundColor: danger },
  outcome: { ...StyleSheet.absoluteFillObject, zIndex: 1, borderRadius: radius.control,
    borderColor: '#005b3f', backgroundColor: '#e7f7ed', borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row', columnGap: space.sm, paddingHorizontal: space.sm },
  verifiedOutcome: { position: 'relative', minHeight: 56, paddingVertical: space.sm },
  status: { ...type.button, color: '#005b3f', flexShrink: 1, textAlign: 'center' },
  warning: { color: danger },
  outcomeFailure: { borderColor: danger, backgroundColor: dangerSoft },
  glyph: { color: '#005b3f', fontSize: 28, lineHeight: 34, fontWeight: '700' },
  glyphFailure: { color: danger, fontSize: 34, lineHeight: 38 },
  error: { ...type.caption, color: danger },
});
