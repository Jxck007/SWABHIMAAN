import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { colors, space } from '../ui/tokens';

const THUMB = 44;
const INSET = 4;
const COMMIT_AT = 0.84;
const webTouchAction: ViewStyle & { touchAction: 'none' } = { touchAction: 'none' };

/** This gesture only requests the existing payment action. It never indicates successful payment. */
export function SlidePayment({ label, tapLabel, busyLabel, font, busy, disabled, reducedMotion, onCommit }: {
  label: string; tapLabel: string; busyLabel: string; font: string; busy: boolean; disabled: boolean;
  reducedMotion: boolean; onCommit: () => void;
}) {
  const position = useRef(new Animated.Value(0)).current;
  const [trackWidth, setTrackWidth] = useState(0);
  const travel = Math.max(0, trackWidth - THUMB - INSET * 2);
  const latest = useRef({ onCommit, travel, reducedMotion, disabled, busy });
  latest.current = { onCommit, travel, reducedMotion, disabled, busy };
  const committed = useRef(false);

  const settle = (target: number) => {
    position.stopAnimation();
    if (latest.current.reducedMotion) position.setValue(target);
    else Animated.spring(position, { toValue: target, bounciness: 0, speed: 24, useNativeDriver: Platform.OS !== 'web' }).start();
  };

  const commit = () => {
    const current = latest.current;
    if (committed.current || current.busy || current.disabled) return;
    committed.current = true;
    settle(current.travel);
    current.onCommit();
  };

  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => {
      const state = latest.current;
      return !committed.current && !state.disabled && !state.busy && state.travel > 0 &&
        dx > 6 && dx > Math.abs(dy) * 1.25;
    },
    onPanResponderGrant: () => position.stopAnimation(),
    onPanResponderMove: (_, { dx }) => {
      const state = latest.current;
      if (!state.disabled && !state.busy) position.setValue(Math.max(0, Math.min(dx, state.travel)));
    },
    onPanResponderRelease: (_, { dx }) => {
      const state = latest.current;
      if (state.travel && !state.disabled && !state.busy && dx >= state.travel * COMMIT_AT) commit();
      else settle(0);
    },
    onPanResponderTerminate: () => settle(0),
  })).current;

  useEffect(() => {
    if (busy) { committed.current = true; position.setValue(travel); }
    else { committed.current = false; position.setValue(0); }
  }, [busy, position, travel]);
  useEffect(() => () => position.stopAnimation(), [position]);

  return <View style={s.root}>
    <Text testID="billing-slide-label" accessibilityLiveRegion={busy?'polite':undefined} style={[s.label, { fontFamily: font }]}>
      {busy ? busyLabel : label}
    </Text>
    <View testID="billing-slider" onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}
      style={[s.track, (busy || disabled) && s.disabled]}>
      <View pointerEvents="none" style={s.rail}>
        <Text aria-hidden style={s.railHint}>› › ›</Text>
      </View>
      <Animated.View {...pan.panHandlers} aria-hidden testID="billing-slide-handle"
        style={[s.thumb, Platform.OS === 'web' && webTouchAction, { transform: [{ translateX: position }] }]}>
        {busy ? <ActivityIndicator size="small" color={colors.onPrimary}/> : <Text style={s.arrow}>›</Text>}
      </Animated.View>
    </View>
    {!busy && <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} testID="billing-pay"
      onPress={commit} style={({ pressed }) => [s.alternative, pressed && { opacity: .7 }]}>
      <Text style={[s.alternativeLabel, { fontFamily: font }]}>{tapLabel}</Text>
    </Pressable>}
  </View>;
}

const s = StyleSheet.create({
  root: { gap: space.xs },
  track: {
    minHeight: 52, justifyContent: 'center', position: 'relative', borderRadius: 27,
    backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.controlBorder,
    paddingHorizontal: INSET + 12,
  },
  disabled: { opacity: .75 },
  thumb: {
    backgroundColor: colors.primary, width: THUMB, height: THUMB, borderRadius: THUMB / 2,
    position: 'absolute', left: INSET, alignItems: 'center', justifyContent: 'center',
  },
  label: { color: colors.primary, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  rail: { alignItems:'flex-end',justifyContent:'center' },
  railHint: { color: colors.controlBorder, fontSize:23,marginRight:6 },
  arrow: { color: colors.onPrimary, fontSize: 31, lineHeight: 34, marginTop: -3 },
  alternative: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  alternativeLabel: { color: colors.primary, textAlign: 'center', textDecorationLine: 'underline', fontSize: 14 },
});
