import { useRef, useState } from 'react';
import { PanResponder, Platform, View } from 'react-native';
import { useThemedStyles } from '../ui/theme';
import type { ThemeColors } from '../ui/tokens';

const THUMB = 48;

/**
 * Two handles on one track, whole numbers only. The parent hears about a value when the finger lifts, so nothing is
 * queried while dragging. A handle left at an end reports that end, which the caller reads as "no limit".
 */
export function RangeSlider({ min, max, low, high, lowLabel, highLabel, format, onChange, onDragging }: {
  min: number; max: number; low: number; high: number; lowLabel: string; highLabel: string;
  format: (value: number) => string; onChange: (low: number, high: number) => void; onDragging?: (dragging: boolean) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<[number, number] | null>(null);
  const [lo, hi] = drag ?? [low, high];
  // The responders are made once, so they read the latest props from here.
  const live = useRef({ min, max, low, high, width, onChange, onDragging });
  live.current = { min, max, low, high, width, onChange, onDragging };
  const moved = (end: 0 | 1, from: number): [number, number] => {
    const now = live.current, next = Math.max(now.min, Math.min(now.max, Math.round(from)));
    return end === 0 ? [Math.min(next, now.high), now.high] : [now.low, Math.max(next, now.low)];
  };
  const responder = (end: 0 | 1) => {
    const at = (dx: number) => {
      const now = live.current, start = end === 0 ? now.low : now.high;
      return moved(end, start + (now.width ? dx / now.width : 0) * (now.max - now.min));
    };
    const done = (dx: number) => { const next = at(dx); setDrag(null); live.current.onDragging?.(false); live.current.onChange(...next); };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => live.current.onDragging?.(true),
      onPanResponderMove: (_, gesture) => setDrag(at(gesture.dx)),
      onPanResponderRelease: (_, gesture) => done(gesture.dx),
      onPanResponderTerminate: (_, gesture) => done(gesture.dx),
    });
  };
  const responders = useRef<ReturnType<typeof responder>[]>(undefined);
  responders.current ??= [responder(0), responder(1)];

  const place = (value: number) => (max > min ? (Math.max(min, Math.min(max, value)) - min) / (max - min) : 0) * width;
  const step = Math.max(1, Math.round((max - min) / 20));
  const thumb = (end: 0 | 1, value: number, label: string) => {
    const nudge = (by: number) => onChange(...moved(end, value + by));
    return <View key={end} testID={end === 0 ? 'price-thumb-min' : 'price-thumb-max'} {...responders.current![end].panHandlers}
      accessible focusable accessibilityRole="adjustable" accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: format(value) }}
      aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={format(value)}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => nudge(event.nativeEvent.actionName === 'increment' ? step : -step)}
      {...(Platform.OS === 'web' && {
        onKeyDown: (event: { key: string; preventDefault: () => void }) => {
          const by = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0;
          if (by) { event.preventDefault(); nudge(by); }
        },
      })}
      style={[styles.thumb, { left: place(value) }]}>
      <View style={styles.knob} />
    </View>;
  };
  return <View style={styles.frame}>
    <View style={styles.track} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <View style={[styles.fill, { left: place(lo), width: Math.max(0, place(hi) - place(lo)) }]} />
      {/* When both sit at the top, the lower handle stays on top so the range can be opened again. */}
      {lo >= max ? [thumb(1, hi, highLabel), thumb(0, lo, lowLabel)] : [thumb(0, lo, lowLabel), thumb(1, hi, highLabel)]}
    </View>
  </View>;
}

const createStyles = (colors: ThemeColors) => ({
  frame: { height: THUMB, paddingHorizontal: THUMB / 2, justifyContent: 'center' } as const,
  track: { height: 4, borderRadius: 2, backgroundColor: colors.border } as const,
  fill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 2, backgroundColor: colors.primary } as const,
  thumb: {
    position: 'absolute', top: 2 - THUMB / 2, marginLeft: -THUMB / 2, width: THUMB, height: THUMB, alignItems: 'center', justifyContent: 'center',
    ...(Platform.OS === 'web' && ({ cursor: 'pointer', touchAction: 'none', userSelect: 'none' } as object)),
  } as const,
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 3, borderColor: colors.primary } as const,
});
