import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from '../ui/useReducedMotion';
import { colors, radius, space, type } from '../ui/tokens';
import { languageFonts, type Locale } from '../onboarding/copy';
import { editOtp, OTP_LENGTH } from './format';
import { fresh } from '../onboarding/fresh-theme';


const danger = colors.danger;
const dangerSoft = colors.dangerSoft;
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
  const fonts = languageFonts(locale, Platform.OS === 'web');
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
      <Text nativeID={fieldId + '-label'} style={[styles.label, { fontFamily: fonts.strong }]}>{label}</Text>
      <View testID="otp-slot-field" style={styles.field} onLayout={event => { width.current = event.nativeEvent.layout.width; }}>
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
        style={[styles.error, { fontFamily: fonts.regular }]}>{error}</Text>}
    </View>
  );
});

function CodeSlot({ digit, rejected, active }: { digit?: string; rejected: boolean; active: boolean }) {
  return <View style={styles.cell}><View testID="otp-slot" style={[styles.slot, active && styles.active, rejected && styles.invalid]}>
    {active && !digit && <View style={[styles.caret, rejected && styles.caretFailure]} />}
    <Text maxFontSizeMultiplier={1.65} style={styles.digit}>{digit}</Text>
  </View></View>;
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  label: { ...type.button, color: colors.text },
  field: { position: 'relative', width: '100%' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm, width: '100%' },
  cell: { flex: 1, minWidth: 0 },
  slot: { width: '100%', minWidth: 0, height: 54, borderRadius: 8, borderWidth: 2, borderTopColor: 'transparent', borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomWidth: 3, borderBottomColor: fresh.fieldEdge, backgroundColor: fresh.cream,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden', paddingVertical: space.xs },
  active: { borderColor: fresh.forest, borderTopColor: fresh.forest, borderLeftColor: fresh.forest, borderRightColor: fresh.forest, borderBottomColor: fresh.forest, backgroundColor:fresh.limeSoft },
  invalid: { borderColor: danger, backgroundColor: dangerSoft },
  digit: { ...type.button, color: colors.text, fontSize: 23, lineHeight: 32, fontVariant: ['tabular-nums'] },
  caret: { position: 'absolute', width: 2, height: 20, borderRadius: 1, backgroundColor: fresh.forest },
  // color: transparent alone is insufficient: Android Chromium can paint
  // selected native input glyphs in its selection color above the slots.
  // Hide the entire painted input (not its semantics or interaction region).
  input: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%', opacity: 0, color: 'transparent', backgroundColor: 'transparent',
    outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'transparent', borderWidth: 0, padding: 0, margin: 0, fontSize: 19 },
  caretFailure: { backgroundColor: danger },
  verifiedOutcome: { minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.sm,
    borderRadius: radius.control, borderWidth: 1, borderColor: fresh.edge, backgroundColor: fresh.limeSoft,
    alignItems: 'center', justifyContent: 'center' },
  status: { ...type.button, color: fresh.forest, textAlign: 'center' },
  error: { ...type.caption, color: danger },
});
