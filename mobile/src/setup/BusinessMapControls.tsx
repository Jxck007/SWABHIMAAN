import { type ThemeColors, radius, size, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { LoadingMotion } from '../ui/LoadingMotion';

/** Native counterpart of mapcn's MapControls (https://www.mapcn.dev/docs/controls):
 * joined zoom buttons, then compass and locate. Each face is 36 dp inside a 48 dp touch target. */
export function BusinessMapControls({ zoomIn, zoomOut, compass, locate, split = false, children }: {
  zoomIn: { label: string; disabled?: boolean; onPress: () => void };
  zoomOut: { label: string; disabled?: boolean; onPress: () => void };
  compass?: { label: string; bearing: number; onPress: () => void };
  locate?: { label: string; fontFamily: string; language: string; busy: boolean; onPress: () => void };
  /** Short maps put compass and locate on the left as icons. Taller ones show locate as a labelled button above the sheet. */
  split?: boolean;
  children?: ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  return <><View testID="business-map-controls" style={[styles.stack, styles.right]} pointerEvents="box-none">
    <View>
      <View style={[styles.chip, styles.zoomChip]} pointerEvents="none"><View style={styles.divider} /></View>
      <ControlButton id="business-map-zoom-in" {...zoomIn} joined="top"><View style={styles.horizontal} /><View style={styles.vertical} /></ControlButton>
      <ControlButton id="business-map-zoom-out" {...zoomOut} joined="bottom"><View style={styles.horizontal} /></ControlButton>
    </View>
    {children}
  </View>
    {(compass || (split && locate)) && <View style={[styles.stack, split ? styles.pairSplit : [styles.right, styles.pairBelow]]} pointerEvents="box-none">
      {compass && <ControlButton id="business-map-compass" label={compass.label} onPress={compass.onPress}>
        <View testID="business-map-needle" style={[styles.needle, { transform: [{ rotate: -compass.bearing + 'deg' }] }]}>
          <View style={styles.north} /><View style={styles.south} />
        </View>
      </ControlButton>}
      {split && locate && <ControlButton id="business-map-recenter" label={locate.label} disabled={locate.busy} busy={locate.busy} onPress={locate.onPress}>
        <LocateIcon busy={locate.busy} />
      </ControlButton>}
    </View>}
    {!split && locate && <View style={styles.locateRow} pointerEvents="box-none">
      <Pressable testID="business-map-recenter" accessibilityRole="button" accessibilityLabel={locate.label} accessibilityLanguage={locate.language}
        accessibilityState={{ disabled: locate.busy, busy: locate.busy }} disabled={locate.busy} onPress={locate.onPress}
        style={({ pressed }) => [styles.locate, pressed && styles.pressed]}>
        <View style={styles.symbol} aria-hidden><LocateIcon busy={locate.busy} /></View>
        <Text style={[styles.locateText, { fontFamily: locate.fontFamily }]}>{locate.label}</Text>
      </Pressable>
    </View>}
  </>;
}

function LocateIcon({ busy }: { busy: boolean }) {
  const styles = useThemedStyles(createStyles);
  return busy ? <LoadingMotion size={24} /> : <>
    <View style={styles.ring} />
    <View style={[styles.tick, styles.tickTop]} /><View style={[styles.tick, styles.tickBottom]} />
    <View style={[styles.tick, styles.tickLeft]} /><View style={[styles.tick, styles.tickRight]} />
  </>;
}

function ControlButton({ id, label, disabled = false, busy = false, joined, onPress, children }: {
  joined?: 'top' | 'bottom'; id: string; label: string; disabled?: boolean; busy?: boolean; onPress: () => void; children: ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);
  return <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy }}
    disabled={disabled} onPress={onPress}
    onFocus={event => setFocused(Platform.OS !== 'web' || !!(event.target as unknown as HTMLElement)?.matches?.(':focus-visible'))}
    onBlur={() => setFocused(false)}
    style={[styles.target, joined === 'top' && styles.targetTop]}>
    {({ pressed }) => <View pointerEvents="none" aria-hidden accessible={false}
      style={[styles.face, joined ? joined === 'top' ? styles.faceTop : styles.faceBottom : styles.chip, pressed && styles.pressed, focused && styles.focus]}>
      <View style={[styles.symbol, disabled && !busy && styles.disabled]}>{children}</View>
    </View>}
  </Pressable>;
}

const face = 36, corner = 10, targetInset = (size.touch - face) / 2;
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  stack: { position: 'absolute', zIndex: 4 },
  right: { top: 0, right: space.sm - targetInset },
  // The zoom targets end where compass starts, so every gap between faces is 12 dp.
  pairBelow: { top: 2 * size.touch },
  pairSplit: { left: space.sm - targetInset, top: size.touch + targetInset, flexDirection: 'row' },
  // Above the map credits and the sheet's rounded edge.
  locateRow: { position: 'absolute', left: space.base, right: space.base, bottom: 44, alignItems: 'center', zIndex: 4 },
  locate: { minHeight: size.touch, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingLeft: space.md, paddingRight: space.base,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
    shadowColor: '#143624', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.14, shadowRadius: 6, elevation: 4 },
  locateText: { ...type.caption, fontSize: 14, color: colors.primary, flexShrink: 1 },
  chip: { borderRadius: corner, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
    shadowColor: '#143624', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 6, elevation: 3 },
  zoomChip: { position: 'absolute', left: targetInset, top: size.touch - face, width: face, height: 2 * face, justifyContent: 'center' },
  divider: { height: 1, backgroundColor: colors.border },
  target: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'flex-start', outlineWidth: 0, elevation: 3 },
  targetTop: { justifyContent: 'flex-end' },
  face: { width: face, height: face, alignItems: 'center', justifyContent: 'center' },
  faceTop: { borderTopLeftRadius: corner, borderTopRightRadius: corner },
  faceBottom: { borderBottomLeftRadius: corner, borderBottomRightRadius: corner },
  pressed: { backgroundColor: colors.primarySoft },
  focus: { outlineStyle: 'solid', outlineWidth: 2, outlineColor: colors.focus, outlineOffset: -2 },
  disabled: { opacity: 0.4 },
  symbol: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', transform: [{ scale: 0.8 }] },
  horizontal: { position: 'absolute', width: 16, height: 2, borderRadius: 1, backgroundColor: colors.primary },
  vertical: { position: 'absolute', width: 2, height: 16, borderRadius: 1, backgroundColor: colors.primary },
  needle: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  north: { width: 0, height: 0, borderLeftWidth: 4.5, borderRightWidth: 4.5, borderBottomWidth: 10,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: colors.danger },
  south: { width: 0, height: 0, borderLeftWidth: 4.5, borderRightWidth: 4.5, borderTopWidth: 10,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: colors.controlBorder },
  ring: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.primary },
  tick: { position: 'absolute', backgroundColor: colors.primary, borderRadius: 1 },
  tickTop: { width: 2, height: 4, top: 1, left: 11 },
  tickBottom: { width: 2, height: 4, bottom: 1, left: 11 },
  tickLeft: { width: 4, height: 2, left: 1, top: 11 },
  tickRight: { width: 4, height: 2, right: 1, top: 11 },
});
