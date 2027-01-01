import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useTextStyle, useThemedStyles } from '../ui/theme';
import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useMotionPreference, useReducedMotion } from '../ui/useReducedMotion';
import { type Locale } from '../onboarding/copy';
import { editOtp, OTP_LENGTH } from './format';


const slotHeight = 56;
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
  const styles = useThemedStyles(createStyles);
  const textStyle = useTextStyle();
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
      nudge.value = withSequence(step(-7, 65), step(7, 85), step(-4, 80), step(3, 65), step(0, 85));
    }
    return () => cancelAnimation(nudge);
  }, [nudge, rejected, reduced]);
  useEffect(() => {
    cancelAnimation(confirmation);
    confirmation.value = verified && !reduced ? 0 : 1;
    if (verified && !reduced) confirmation.value = withTiming(1, {
      duration: 420, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System,
    });
    return () => cancelAnimation(confirmation);
  }, [confirmation, reduced, verified]);
  const rejectionMotion = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.value }] }));
  const confirmationMotion = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.65 * confirmation.value,
    transform: [{ scale: 0.95 + 0.05 * confirmation.value }],
  }));
  const width = useRef(0);
  const [rowWidth, setRowWidth] = useState(0);
  const node = useRef<TextInput>(null);
  const latestValue = useRef(value);
  latestValue.current = value;
  const [tapSelection, setTapSelection] = useState<{ start: number; end: number }>();
  const [cursor, setCursor] = useState<number | null>(null);
  const restore = useRef<{start:number;end:number} | null>(null);
  const selectedRange = useRef<{start:number;end:number} | undefined>(undefined);
  // In a real mobile browser selectionchange can already describe the *new*
  // caret when onChange fires. Capture the prior range before the IME edit.
  const beforeEdit = useRef<{start:number;end:number} | undefined>(undefined);
  useEffect(() => {
    if (Platform.OS !== 'web' || verified) return;
    const input = node.current as unknown as HTMLInputElement | null;
    if (!input) return;
    let started = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => { started = performance.now(); };
    const captureRange = () => {
      if (input.selectionStart !== null && input.selectionEnd !== null) {
        beforeEdit.current = { start: input.selectionStart, end: input.selectionEnd };
      }
    };
    const end = (event: MouseEvent) => {
      // Normal tap/click selects the actual visible slot. Preserve the native
      // long-press menu so manual paste remains available.
      if (performance.now() - started > 420 || input.disabled) return;
      const slots = Array.from(input.parentElement?.querySelectorAll('[data-testid="otp-slot"]') ?? []);
      const closest = slots.reduce<{index:number;distance:number} | null>((best, cell, index) => {
        const rect = cell.getBoundingClientRect();
        const distance = Math.abs(event.clientX - (rect.left + rect.right) / 2);
        return !best || distance < best.distance ? {index,distance} : best;
      }, null);
      if (!closest) return;
      const slot = Math.min(latestValue.current.length, closest.index);
      clearTimeout(timer);
      // Let the browser focus the real input first (required for mobile IME).
      // Then replace the default pixel-to-text caret with our slot selection.
      timer = setTimeout(() => {
        if (document.activeElement !== input) return;
        const selection = {start:slot,end:Math.min(latestValue.current.length,slot+1)};
        selectedRange.current = selection;
        input.setSelectionRange(selection.start, selection.end);
        setCursor(slot);
      }, 0);
    };
    input.addEventListener('pointerdown', start);
    input.addEventListener('click', end);
    input.addEventListener('beforeinput', captureRange);
    return () => {
      clearTimeout(timer);
      input.removeEventListener('pointerdown', start);
      input.removeEventListener('click', end);
      input.removeEventListener('beforeinput', captureRange);
    };
  }, [verified]);
  useLayoutEffect(() => {
    const selection = restore.current;
    if (!selection) return;
    restore.current = null;
    selectedRange.current = selection;
    setCursor(selection.start);
    if (Platform.OS === 'web') {
      const input = node.current as unknown as HTMLInputElement | null;
      if(document.activeElement === input) input?.setSelectionRange(selection.start, selection.end);
    } else setTapSelection(selection);
  }, [value]);
  useEffect(() => {
    if (!value) {
      selectedRange.current = {start:0,end:0};
      beforeEdit.current = undefined;
      setCursor(0);
    }
  }, [value]);
  const active = Math.min(cursor ?? value.length, value.length, OTP_LENGTH - 1);
  return (
    <View style={styles.group}>
      <Text nativeID={fieldId + '-label'} style={[styles.label, textStyle('label', locale)]}>{label}</Text>
      <View testID="otp-slot-field" style={styles.field} onLayout={event => { width.current = event.nativeEvent.layout.width; setRowWidth(width.current); }}>
        {!verified && <Animated.View testID="otp-slot-feedback" pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.row, rejectionMotion]}>
          {indices.map(index => (
            <CodeSlot key={index} digit={value[index]?.trim() || undefined}
              rejected={rejected} active={focused && active === index} />
          ))}
          <FocusFrame index={active} width={rowWidth} visible={focused && !rejected && props.editable !== false} reduced={reduced} />
        </Animated.View>}
        {verified && <Animated.View testID="otp-success" style={[styles.verifiedOutcome, confirmationMotion]}>
          <Text testID="otp-verified-status" accessibilityRole="text" accessibilityLiveRegion="polite"
            style={[styles.status, textStyle('label', locale, 'strong')]}>{verifiedLabel}</Text>
        </Animated.View>}
        {Platform.OS === 'web' && <style>{`input[data-testid="otp-code"],input[data-testid="otp-code"]:focus,input[data-testid="otp-code"]:focus-visible {opacity:0 !important;color:transparent !important;background:transparent !important;border:0 !important;outline:none !important;box-shadow:none !important;caret-color:transparent !important;-webkit-text-fill-color:transparent !important;-webkit-tap-highlight-color:transparent;}input[data-testid="otp-code"]::selection{color:transparent;background:transparent;}`}</style>}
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
            const selection = beforeEdit.current ?? selectedRange.current;
            beforeEdit.current = undefined;
            const adjusted = editOtp(value, raw, selection);
            restore.current = null;
            if (adjusted !== raw && adjusted !== value) {
              // A deletion in the middle leaves an empty slot rather than
              // sliding the later digits left. Restore that blank as the next
              // selected character so the new digit replaces it in-place.
              const blank = Array.from(adjusted).findIndex((digit,index)=>digit===' ' && value[index]!==' ');
              if (blank >= 0) restore.current = {start:blank,end:blank+1};
              else if (!adjusted.includes(' ')) restore.current = {start:adjusted.length,end:adjusted.length};
            }
            setTapSelection(undefined);
            props.onChangeText?.(adjusted);
          }}
          onKeyPress={event => { setTapSelection(undefined); props.onKeyPress?.(event); }}
          onSelectionChange={event => {
            selectedRange.current = event.nativeEvent.selection;
            setCursor(event.nativeEvent.selection.start);
            props.onSelectionChange?.(event);
          }}
          style={styles.input} caretHidden selectionColor="transparent" autoCapitalize="none" autoCorrect={false}
          selectTextOnFocus={false} contextMenuHidden={false} underlineColorAndroid="transparent"
        />}
      </View>
      {!!error && <Text nativeID={fieldId + '-error'} accessibilityRole="alert" accessibilityLiveRegion="polite"
        style={[styles.error, textStyle('bodySmall', locale)]}>{error}</Text>}
    </View>
  );
});

function CodeSlot({ digit, rejected, active }: { digit?: string; rejected: boolean; active: boolean }) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.cell}><View testID="otp-slot" style={[styles.slot, !!digit && styles.filled, active && styles.active, rejected && styles.invalid]}>
    {active && !digit && <Caret rejected={rejected} />}
    {!!digit && <Digit key={digit} digit={digit} rejected={rejected} />}
  </View></View>;
}

/** One frame slides from box to box, after ExpoKit's OTP input. Its leading edge arrives first, so it stretches on the way. */
function FocusFrame({ index, width, visible, reduced }: { index: number; width: number; visible: boolean; reduced: boolean }) {
  const styles = useThemedStyles(createStyles);
  const cell = (width - space.sm * (OTP_LENGTH - 1)) / OTP_LENGTH;
  const x = index * (cell + space.sm);
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  const opacity = useSharedValue(0);
  const place = useRef<{ x: number; cell: number } | null>(null);
  useEffect(() => {
    if (width <= 0) return;
    const from = place.current;
    place.current = { x, cell };
    const fast = { damping: 26, stiffness: 420, mass: 0.7 };
    const slow = { damping: 25, stiffness: 210, mass: 0.8 };
    // Resizing the row must not look like a move.
    const slide = !reduced && !!from && from.cell === cell && from.x !== x;
    left.value = slide ? withSpring(x, x > from.x ? slow : fast) : x;
    right.value = slide ? withSpring(x + cell, x > from.x ? fast : slow) : x + cell;
  }, [cell, left, reduced, right, width, x]);
  useEffect(() => { opacity.value = withTiming(visible ? 1 : 0, { duration: 120, reduceMotion: ReduceMotion.System }); }, [opacity, visible]);
  const frame = useAnimatedStyle(() => ({ left: left.value, width: Math.max(0, right.value - left.value), opacity: opacity.value }));
  return <Animated.View testID="otp-focus-frame" pointerEvents="none" style={[styles.frame, frame]} />;
}

function Digit({ digit, rejected }: { digit: string; rejected: boolean }) {
  const styles = useThemedStyles(createStyles);
  const reduced = useMotionPreference();
  const pop = useSharedValue(reduced === false ? 0.4 : 1);
  useEffect(() => {
    // Only the arrival of a digit is animated, never a change of preference.
    pop.value = reduced === null || reduced ? 1 : withSequence(withTiming(0.4, { duration: 0 }), withSpring(1, { damping: 12, stiffness: 340, mass: 0.6 }));
  }, [pop, reduced]);
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return <Animated.Text maxFontSizeMultiplier={1.65} style={[styles.digit, rejected && styles.digitFailure, scale]}>{digit}</Animated.Text>;
}

function Caret({ rejected }: { rejected: boolean }) {
  const styles = useThemedStyles(createStyles);
  const reduced = useReducedMotion();
  const on = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(on);
    on.value = 1;
    if (!reduced) on.value = withRepeat(withSequence(withDelay(450, withTiming(0, { duration: 140 })), withDelay(300, withTiming(1, { duration: 140 }))), -1, false);
    return () => cancelAnimation(on);
  }, [on, reduced]);
  const blink = useAnimatedStyle(() => ({ opacity: on.value }));
  return <Animated.View style={[styles.caret, rejected && styles.caretFailure, blink]} />;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  group: { gap: space.sm },
  label: { color: colors.text },
  field: { position: 'relative', width: '100%' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm, width: '100%' },
  cell: { flex: 1, minWidth: 0 },
  slot: { width: '100%', minWidth: 0, height: slotHeight, borderRadius: radius.control, borderWidth: 1.5, borderColor: colors.controlBorder, backgroundColor: colors.canvas,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden', paddingVertical: space.xs },
  filled: { borderColor: colors.secondary, backgroundColor: colors.surface },
  active: { borderWidth: 2, backgroundColor: colors.primarySoft },
  frame: { position: 'absolute', top: 0, height: slotHeight, borderRadius: radius.control, borderWidth: 2, borderColor: colors.primary },
  invalid: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  // eslint-disable-next-line no-restricted-syntax -- large OTP digits are the same in every language
  digit: { ...type.button, color: colors.text, fontSize: 23, lineHeight: 32, fontVariant: ['tabular-nums'] },
  digitFailure: { color: colors.danger },
  caret: { position: 'absolute', width: 2, height: 20, borderRadius: 1, backgroundColor: colors.primary },
  // color: transparent alone is insufficient: Android Chromium can paint
  // selected native input glyphs in its selection color above the slots.
  // Hide the entire painted input (not its semantics or interaction region).
  input: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', opacity: 0, color: 'transparent', backgroundColor: 'transparent',
    // eslint-disable-next-line no-restricted-syntax -- invisible input; the size only keeps the caret hit area stable
    outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'transparent', borderWidth: 0, padding: 0, margin: 0, fontSize: 19 },
  caretFailure: { backgroundColor: colors.danger },
  verifiedOutcome: { minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.sm,
    borderRadius: radius.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center' },
  status: { color: colors.primary, textAlign: 'center' },
  error: { color: colors.danger },
});
