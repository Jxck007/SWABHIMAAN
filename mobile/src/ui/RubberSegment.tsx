import type { ThemeColors } from './tokens';
import { useThemedStyles } from './theme';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import * as Haptics from 'expo-haptics';
import {
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export type RubberSegmentItem =
  | string
  | {
      value: string;
      label?: string;
      render?: (active: boolean) => ReactNode;
      testID?: string;
      accessibilityLabel?: string;
      accessibilityHint?: string;
    };

export type RubberSegmentProps = {
  items: RubberSegmentItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, index: number) => void;
  trackColor?: string;
  thumbColor?: string;
  thumbBorderColor?: string;
  textColor?: string;
  activeTextColor?: string;
  size?: 'sm' | 'md' | 'lg';
  radius?: number;
  inset?: number;
  equalSlots?: boolean;
  stretch?: number;
  squash?: number;
  speed?: number;
  glide?: number;
  draggable?: boolean;
  reduceMotion?: boolean;
  testID?: string;
  indicatorTestID?: string;
  accessibilityLabel?: string;
};

function itemValue(item: RubberSegmentItem): string {
  return typeof item === 'string' ? item : item.value;
}

/** A light tick as the pill reaches another tab, on phones that have one. */
const tick = () => { void Haptics.selectionAsync().catch(() => {}); };

const sizeHeights = { sm: 44, md: 56, lg: 64 } as const;

export function RubberSegment({
  items,
  value,
  defaultValue,
  onChange,
  trackColor = '#1c1c1e',
  thumbColor = '#fafafa',
  thumbBorderColor,
  textColor = '#fafafa',
  activeTextColor = '#18181b',
  size = 'md',
  radius = 13,
  inset = 4,
  equalSlots = true,
  stretch = 100,
  squash = 3,
  speed = 1,
  glide = 75,
  draggable = true,
  reduceMotion = false,
  testID,
  indicatorTestID,
  accessibilityLabel,
}: RubberSegmentProps) {
  const styles = useThemedStyles(createStyles);
  const [internal, setInternal] = useState(defaultValue ?? (items[0] ? itemValue(items[0]) : ''));
  const currentValue = value !== undefined ? value : internal;
  const activeIndex = Math.max(
    0,
    items.findIndex(item => itemValue(item) === currentValue),
  );
  const [innerW, setInnerW] = useState(0);
  const count = Math.max(1, items.length);
  const slotW = innerW / count;

  // Dual-edge rubber pill coordinates (in px inside bottomNavInner)
  const leftEdge = useSharedValue(0);
  const rightEdge = useSharedValue(0);
  const scaleY = useSharedValue(1);
  const visible = useSharedValue(0);
  /** Set while a finger or mouse holds the pill; `hover` is the slot under it. */
  const drag = useRef<{ startX: number; startLeft: number; hover: number; moved: boolean } | null>(null);
  const touchedSlot = useRef(-1);
  const swallowPress = useRef(false);
  // The slot under the pill during a drag. Only its look changes; the section opens on release.
  const [hovered, setHovered] = useState<number | null>(null);

  const outerH = sizeHeights[size];
  const innerRadius = Math.max(4, radius - inset);
  const speedScale = Math.max(0.35, Math.min(3, speed));
  const stretchRatio = Math.max(0, Math.min(1.5, stretch / 100));
  const glideNorm = Math.max(0, Math.min(1, glide / 100));

  const animateToIndex = useCallback(
    (targetIdx: number, instant = false) => {
      if (slotW <= 0) return;
      const targetL = targetIdx * slotW + 1;
      const targetR = (targetIdx + 1) * slotW - 1;

      if (instant || reduceMotion || visible.value === 0) {
        leftEdge.value = targetL;
        rightEdge.value = targetR;
        scaleY.value = 1;
        visible.value = 1;
        return;
      }

      const movingRight = targetL > leftEdge.value;
      const baseLeadMs = Math.round((130 + glideNorm * 85) / speedScale);
      const trailExtraMs = Math.round((95 + stretchRatio * 155) / speedScale);
      const leadMs = Math.max(95, baseLeadMs);
      const trailMs = Math.max(190, baseLeadMs + trailExtraMs);
      const leadEase = Easing.bezier(0.16, 1, 0.3, 1);
      const trailEase = Easing.bezier(0.55, 0, 0.28, 1);

      if (movingRight) {
        rightEdge.value = withTiming(targetR, { duration: leadMs, easing: leadEase, reduceMotion: ReduceMotion.System });
        leftEdge.value = withTiming(targetL, { duration: trailMs, easing: trailEase, reduceMotion: ReduceMotion.System });
      } else {
        leftEdge.value = withTiming(targetL, { duration: leadMs, easing: leadEase, reduceMotion: ReduceMotion.System });
        rightEdge.value = withTiming(targetR, { duration: trailMs, easing: trailEase, reduceMotion: ReduceMotion.System });
      }

      if (squash > 0) {
        const dip = Math.max(0.88, 1 - squash * 0.014);
        scaleY.value = withSequence(
          withTiming(dip, { duration: Math.round(leadMs * 0.65), easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }),
          withSpring(1, { damping: 14, stiffness: 320, mass: 0.7, reduceMotion: ReduceMotion.System }),
        );
      }
    },
    [glideNorm, leftEdge, reduceMotion, rightEdge, scaleY, slotW, speedScale, squash, stretchRatio, visible],
  );

  useEffect(() => {
    if (slotW <= 0) return;
    const isInitial = visible.value === 0;
    animateToIndex(activeIndex, isInitial);
  }, [activeIndex, animateToIndex, slotW, visible]);

  const selectIndex = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      const item = items[clamped];
      if (!item) return;
      const v = itemValue(item);
      if (value === undefined) setInternal(v);
      animateToIndex(clamped, false);
      if (v !== currentValue) onChange?.(v, clamped);
    },
    [animateToIndex, currentValue, items, onChange, value],
  );

  const thumbStyle = useAnimatedStyle(() => {
    const w = Math.max(0, rightEdge.value - leftEdge.value);
    return {
      opacity: visible.value,
      width: w,
      transform: [
        { translateX: leftEdge.value },
        { scaleY: scaleY.value },
      ],
    };
  });

  const grab = (x: number) => {
    if (!draggable || slotW <= 0 || visible.value === 0) return;
    drag.current = { startX: x, startLeft: leftEdge.value, hover: activeIndex, moved: false };
  };
  const follow = (x: number) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved) {
      d.moved = true;
      cancelAnimation(leftEdge);
      cancelAnimation(rightEdge);
      d.startLeft = leftEdge.value;
      setHovered(activeIndex);
    }
    // The pill stays inside the bar.
    const left = Math.min((count - 1) * slotW + 1, Math.max(1, d.startLeft + x - d.startX));
    leftEdge.value = left;
    rightEdge.value = left + slotW - 2;
    const hover = Math.min(count - 1, Math.max(0, Math.round((left - 1) / slotW)));
    if (hover !== d.hover) {
      d.hover = hover;
      setHovered(hover);
      tick();
    }
  };
  const drop = (cancelled = false) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    setHovered(null);
    // A mouse sends a click right after the release; it must not count as a tap on a tab.
    swallowPress.current = true;
    setTimeout(() => { swallowPress.current = false; }, 50);
    if (cancelled) animateToIndex(activeIndex);
    else selectIndex(d.hover);
  };
  // The responder is made once, so it reads the current handlers instead of the first ones.
  const live = useRef({ grab, follow, drop });
  live.current = { grab, follow, drop };
  const activeRef = useRef(activeIndex);
  activeRef.current = activeIndex;
  const [pan] = useState(() => PanResponder.create({
    // Taps stay with the tabs. Only a sideways move that began on the pill takes the touch over.
    onMoveShouldSetPanResponderCapture: (_, g) => touchedSlot.current === activeRef.current && g.numberActiveTouches === 1 && Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: () => live.current.grab(0),
    onPanResponderMove: (_, g) => live.current.follow(g.dx),
    onPanResponderRelease: () => live.current.drop(),
    onPanResponderTerminate: () => live.current.drop(true),
  }));

  const dragProps: object = !draggable ? {} : Platform.OS !== 'web' ? pan.panHandlers : {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || !e.isPrimary) return;
      const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
      if (x >= leftEdge.value && x <= rightEdge.value) grab(e.clientX);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || (!d.moved && Math.abs(e.clientX - d.startX) < 6)) return;
      if (!d.moved) e.currentTarget.setPointerCapture?.(e.pointerId);
      follow(e.clientX);
    },
    onPointerUp: () => drop(),
    onPointerCancel: () => drop(true),
  };
  // On web a sideways drag on the pill must not turn into a page scroll, which would cancel it.
  const webTouch = Platform.OS === 'web' && draggable ? ({ touchAction: 'pan-y', userSelect: 'none' } as object) : null;

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.track,
        {
          backgroundColor: trackColor,
          borderRadius: radius,
          padding: inset,
          minHeight: outerH + inset * 2,
        },
      ]}
    >
      <View
        style={[styles.inner, webTouch]}
        onLayout={e => setInnerW(e.nativeEvent.layout.width)}
        {...dragProps}
      >
        <Animated.View
          pointerEvents="none"
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          testID={indicatorTestID}
          style={[
            styles.thumb,
            {
              borderRadius: innerRadius,
              backgroundColor: thumbColor,
              borderColor: thumbBorderColor ?? 'transparent',
              borderWidth: thumbBorderColor ? 1 : 0,
            },
            thumbStyle,
          ]}
        />
        {items.map((item, idx) => {
          const val = itemValue(item);
          const isActive = idx === activeIndex;
          const lit = idx === (hovered ?? activeIndex);
          const isObj = typeof item !== 'string';
          return (
            <Pressable
              key={val}
              testID={isObj ? item.testID : undefined}
              accessibilityRole="button"
              accessibilityLabel={isObj ? item.accessibilityLabel : item}
              accessibilityHint={isObj ? item.accessibilityHint : undefined}
              accessibilityState={{ selected: isActive }}
              onTouchStart={() => { touchedSlot.current = idx; }}
              onPress={() => { if (!swallowPress.current) selectIndex(idx); }}
              style={({ pressed }) => [
                styles.slot,
                equalSlots && styles.equalSlot,
                { borderRadius: innerRadius, minHeight: outerH - 2 },
                pressed && !reduceMotion && styles.slotPressed,
              ]}
            >
              {isObj && item.render ? (
                item.render(lit)
              ) : (
                <Text
                  numberOfLines={2}
                  style={[styles.label, { color: lit ? activeTextColor : textColor }]}
                >
                  {isObj ? item.label ?? item.value : item}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default RubberSegment;

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  track: {
    width: '100%',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#143624',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.09,
    shadowRadius: 10,
    elevation: 3,
  },
  inner: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'stretch',
    width: '100%',
  },
  thumb: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  slot: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  equalSlot: {
    flex: 1,
  },
  slotPressed: {
    transform: [{ scale: 0.96 }],
  },
  label: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    lineHeight: 16,
    textAlign: 'center',
  },
});
