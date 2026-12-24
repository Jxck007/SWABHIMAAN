import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from '../ui/useReducedMotion';
import { colors, radius, space, type } from '../ui/tokens';
import { languageFonts, type Locale } from '../onboarding/copy';
import { editOtp, OTP_LENGTH } from './format';


const danger = '#9D2F26';
const dangerSoft = '#FBEDE9';
const indices = Array.from({ length: OTP_LENGTH }, (_, index) => index);

type Props = TextInputProps & {
  label: string;
  locale: Locale;
  focused: boolean;
  rejected?: boolean;
  verified?: boolean;
  verifiedLabel: string;
  error?: string;
  fieldId: string;
  value: string;
};

/** The slots are decorative. One actual text field handles selection, paste and autofill. */
export const CodeSlots = forwardRef<TextInput, Props>(function CodeSlots(
  { label, locale, focused, rejected = false, verified = false, verifiedLabel, error, fieldId, value, ...props }, ref,
) {
  const fonts = languageFonts(locale);
  const reduced = useReducedMotion();
  const nudge = useSharedValue(0);
  const confirmation = useSharedValue(1);
  // Brief inline feedback; input, tap targets and layout never move.
  useEffect(() => {
    cancelAnimation(nudge);
    nudge.value = 0;
    if (rejected && !reduced) {
      const step = (to: number, duration: number) =>
        withTiming(to, { duration, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System });
      nudge.value = withSequence(step(-3, 50), step(3, 65), step(-2, 55), step(0, 70));
    }
    return () => cancelAnimation(nudge);
  }, [nudge, rejected, reduced]);
  useEffect(() => {
    cancelAnimation(confirmation);
    confirmation.value = verified && !reduced ? 0 : 1;
    if (verified && !reduced) confirmation.value = withTiming(1, {
      duration: 240, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System,
    });
    return () => cancelAnimation(confirmation);
  }, [confirmation, reduced, verified]);
  const rejectionMotion = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.value }] }));
  const confirmationMotion = useAnimatedStyle(() => ({
    opacity: 0.65 + 0.35 * confirmation.value,
    transform: [{ scale: 0.975 + 0.025 * confirmation.value }],
  }));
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
  const active = Math.min(cursor ?? value.length, value.length, OTP_LENGTH - 1);
  return (
    <View style={styles.group}>
      <Text nativeID={fieldId + '-label'} style={[styles.label, { fontFamily: fonts.strong }]}>{label}</Text>
      <View style={styles.field} onLayout={event => { width.current = event.nativeEvent.layout.width; }}>
        {!verified && <Animated.View testID="otp-slot-feedback" pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.row, rejectionMotion]}>
          {indices.map(index => (
            <CodeSlot key={index} digit={value[index]?.trim() || undefined}
              rejected={rejected} active={focused && active === index} />
          ))}
        </Animated.View>}
        {verified && <Animated.View testID="otp-success" style={[styles.verifiedOutcome, confirmationMotion]}>
          <Text testID="otp-verified-status" accessibilityRole="text" accessibilityLiveRegion="polite"
            style={[styles.status, { fontFamily: fonts.strong }]}>{verifiedLabel}</Text>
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
      </View>
      {!!error && <Text nativeID={fieldId + '-error'} accessibilityRole="alert" accessibilityLiveRegion="polite"
        style={[styles.error, { fontFamily: fonts.regular }]}>{error}</Text>}
    </View>
  );
});

function CodeSlot({ digit, rejected, active }: { digit?: string; rejected: boolean; active: boolean }) {
  return <View testID="otp-slot" style={[styles.slot, active && styles.active, rejected && styles.invalid]}>
    {active && !digit && <View style={[styles.caret, rejected && styles.caretFailure]} />}
    <Text maxFontSizeMultiplier={1.65} style={styles.digit}>{digit}</Text>
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  label: { ...type.button, color: '#111e18' },
  field: { position: 'relative', width: '100%', maxWidth: 380 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm, width: '100%' },
  slot: { flex: 1, minWidth: 0, minHeight: 56, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden', paddingVertical: space.xs },
  active: { borderWidth: 2, borderColor: colors.primary },
  invalid: { borderColor: danger, backgroundColor: dangerSoft },
  digit: { ...type.button, color: '#111e18', fontSize: 23, lineHeight: 32, fontVariant: ['tabular-nums'] },
  caret: { position: 'absolute', width: 2, height: 20, borderRadius: 1, backgroundColor: '#005b3f' },
  input: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', color: 'transparent', backgroundColor: 'transparent',
    outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'transparent', borderWidth: 0, padding: 0, margin: 0, fontSize: 19 },
  caretFailure: { backgroundColor: danger },
  verifiedOutcome: { minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.sm,
    borderRadius: radius.control, borderWidth: 1, borderColor: '#dcece2', backgroundColor: '#e7f7ed',
    alignItems: 'center', justifyContent: 'center' },
  status: { ...type.button, color: '#005b3f', textAlign: 'center' },
  error: { ...type.caption, color: danger },
});
