import type { ThemeColors } from './tokens';
import { useThemedStyles } from './theme';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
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
  const prevIndex = useRef(activeIndex);
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startLeft: number;
    moved: boolean;
    hoverIndex: number;
  }>({ active: false, startX: 0, startLeft: 0, moved: false, hoverIndex: activeIndex });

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
    prevIndex.current = activeIndex;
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

  const webDragProps: Record<string, unknown> =
    Platform.OS === 'web' && draggable
      ? {
          onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
            if (slotW <= 0) return;
            dragState.current = {
              active: true,
              startX: e.clientX,
              startLeft: leftEdge.value,
              moved: false,
              hoverIndex: activeIndex,
            };
          },
          onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
            const d = dragState.current;
            if (!d.active || slotW <= 0) return;
            const dx = e.clientX - d.startX;
            if (!d.moved && Math.abs(dx) < 6) return;
            d.moved = true;
            const maxL = (count - 1) * slotW + 1;
            let rawL = d.startLeft + dx;
            // Subtle rubber resistance past track ends
            if (rawL < 1) rawL = 1 + (rawL - 1) * 0.22;
            if (rawL > maxL) rawL = maxL + (rawL - maxL) * 0.22;
            leftEdge.value = rawL;
            rightEdge.value = rawL + slotW - 2;
            d.hoverIndex = Math.max(0, Math.min(count - 1, Math.round((rawL - 1) / slotW)));
          },
          onPointerUp: () => {
            const d = dragState.current;
            if (!d.active) return;
            d.active = false;
            if (d.moved) {
              selectIndex(d.hoverIndex);
            }
          },
          onPointerCancel: () => {
            const d = dragState.current;
            if (!d.active) return;
            d.active = false;
            animateToIndex(activeIndex, false);
          },
        }
      : {};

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
        style={styles.inner}
        onLayout={e => setInnerW(e.nativeEvent.layout.width)}
        {...(Platform.OS === 'web' ? (webDragProps as object) : {})}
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
          const isObj = typeof item !== 'string';
          return (
            <Pressable
              key={val}
              testID={isObj ? item.testID : undefined}
              accessibilityRole="button"
              accessibilityLabel={isObj ? item.accessibilityLabel : item}
              accessibilityHint={isObj ? item.accessibilityHint : undefined}
              accessibilityState={{ selected: isActive }}
              onPress={() => selectIndex(idx)}
              style={({ pressed }) => [
                styles.slot,
                equalSlots && styles.equalSlot,
                { borderRadius: innerRadius, minHeight: outerH - 2 },
                pressed && !reduceMotion && styles.slotPressed,
              ]}
            >
              {isObj && item.render ? (
                item.render(isActive)
              ) : (
                <Text
                  numberOfLines={2}
                  style={[styles.label, { color: isActive ? activeTextColor : textColor }]}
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
