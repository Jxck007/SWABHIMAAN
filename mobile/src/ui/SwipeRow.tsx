import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { ThemedText as Text, useThemedStyles } from './theme';
import { radius, type ThemeColors } from './tokens';
import { useReducedMotion } from './useReducedMotion';

const action = 96;

/** Swipe left to show Delete, or swipe most of the way across to delete at once. The list offers a button too. */
export function SwipeRow({ children, deleteLabel, fontFamily, onDelete }: { children: ReactNode; deleteLabel: string; fontFamily: string; onDelete: () => void }) {
  const styles = useThemedStyles(createStyles);
  const reduced = useReducedMotion();
  const x = useRef(new Animated.Value(0)).current;
  const width = useRef(0), from = useRef(0);
  const [open, setOpen] = useState(false), [moving, setMoving] = useState(false);
  const latest = useRef({ reduced, onDelete }); latest.current = { reduced, onDelete };
  const settle = (to: number, done?: () => void) => {
    const end = () => { setOpen(to === -action); setMoving(false); done?.(); };
    if (latest.current.reduced) { x.setValue(to); end(); return; }
    Animated.timing(x, { toValue: to, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(end);
  };
  // A browser still sends a click to the row when a swipe ends on it; that click must not open the row.
  const swiped = useRef(false), front = useRef<View>(null);
  useEffect(() => {
    const node = front.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !node) return;
    const down = () => { swiped.current = false; };
    const click = (event: Event) => { if (swiped.current) { event.stopPropagation(); event.preventDefault(); swiped.current = false; } };
    node.addEventListener('pointerdown', down, true);
    node.addEventListener('click', click, true);
    return () => { node.removeEventListener('pointerdown', down, true); node.removeEventListener('click', click, true); };
  }, []);
  const sideways = (dx: number, dy: number) => Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.5;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => sideways(g.dx, g.dy),
    onMoveShouldSetPanResponderCapture: (_, g) => sideways(g.dx, g.dy),
    onPanResponderGrant: () => { swiped.current = true; setMoving(true); x.stopAnimation(value => { from.current = value; }); },
    onPanResponderMove: (_, g) => x.setValue(Math.min(0, from.current + g.dx)),
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: (_, g) => {
      const moved = -(from.current + g.dx);
      if (width.current && moved > width.current * .6) settle(-width.current, () => latest.current.onDelete());
      else settle(moved > action / 2 ? -action : 0);
    },
    onPanResponderTerminate: () => settle(0),
  })).current;
  return <View style={styles.clip} onLayout={event => { width.current = event.nativeEvent.layout.width; }}>
    {(open || moving) && <View style={styles.behind}>
      <Pressable testID="swipe-delete" accessibilityRole="button" accessibilityLabel={deleteLabel} onPress={onDelete} style={styles.delete}>
        <Text style={[styles.label, { fontFamily }]}>{deleteLabel}</Text>
      </Pressable>
    </View>}
    <Animated.View ref={front} {...pan.panHandlers} style={[Platform.OS === 'web' && ({ touchAction: 'pan-y', userSelect: 'none' } as unknown as ViewStyle), { transform: [{ translateX: x }] }]}>{children}</Animated.View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  clip: { overflow: 'hidden', borderRadius: radius.panel },
  behind: { ...StyleSheet.absoluteFillObject, alignItems: 'flex-end', backgroundColor: colors.dangerSoft, borderRadius: radius.panel },
  delete: { width: action, flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.danger, fontSize: 14, lineHeight: 20, maxWidth: action - 16, textAlign: 'center' },
});
