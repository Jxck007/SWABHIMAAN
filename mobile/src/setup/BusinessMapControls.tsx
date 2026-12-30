import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { LoadingMotion } from '../ui/LoadingMotion';
import { colors, radius, size, space } from '../ui/tokens';

/** Native counterpart of mapcn's MapControls (https://www.mapcn.dev/docs/controls):
 * joined zoom buttons, then compass and locate, each in its own group. */
export function BusinessMapControls({ zoomIn, zoomOut, compass, locate, split = false, children }: {
  zoomIn: { label: string; disabled?: boolean; onPress: () => void };
  zoomOut: { label: string; disabled?: boolean; onPress: () => void };
  compass?: { label: string; bearing: number; onPress: () => void };
  locate?: { label: string; busy: boolean; onPress: () => void };
  /** Short maps put compass and locate on the left, clear of the pin and layer switch. */
  split?: boolean;
  children?: ReactNode;
}) {
  return <><View testID="business-map-controls" style={[styles.stack, styles.right]} pointerEvents="box-none">
    <View style={styles.group}>
      <ControlButton id="business-map-zoom-in" {...zoomIn}><View style={styles.horizontal} /><View style={styles.vertical} /></ControlButton>
      <View style={styles.divider} />
      <ControlButton id="business-map-zoom-out" {...zoomOut}><View style={styles.horizontal} /></ControlButton>
    </View>
    {children}
  </View>
    {(compass || locate) && <View style={[styles.stack, split ? styles.pairSplit : [styles.right, styles.pairBelow]]} pointerEvents="box-none">
      {compass && <View style={styles.group}>
        <ControlButton id="business-map-compass" label={compass.label} onPress={compass.onPress}>
          <View testID="business-map-needle" style={[styles.needle, { transform: [{ rotate: -compass.bearing + 'deg' }] }]}>
            <View style={styles.north} /><View style={styles.south} />
          </View>
        </ControlButton>
      </View>}
      {locate && <View style={styles.group}>
        <ControlButton id="business-map-recenter" label={locate.label} disabled={locate.busy} busy={locate.busy} onPress={locate.onPress}>
          {locate.busy ? <LoadingMotion size={24} /> : <>
            <View style={styles.ring} />
            <View style={[styles.tick, styles.tickTop]} /><View style={[styles.tick, styles.tickBottom]} />
            <View style={[styles.tick, styles.tickLeft]} /><View style={[styles.tick, styles.tickRight]} />
          </>}
        </ControlButton>
      </View>}
    </View>}
  </>;
}

function ControlButton({ id, label, disabled = false, busy = false, onPress, children }: {
  id: string; label: string; disabled?: boolean; busy?: boolean; onPress: () => void; children: ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  return <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy }}
    disabled={disabled} onPress={onPress}
    onFocus={event => setFocused(Platform.OS !== 'web' || !!(event.target as unknown as HTMLElement)?.matches?.(':focus-visible'))}
    onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.button, pressed && styles.pressed, focused && styles.focus]}>
    <View pointerEvents="none" aria-hidden accessible={false} style={[styles.symbol, disabled && !busy && styles.disabled]}>{children}</View>
  </Pressable>;
}

const styles = StyleSheet.create({
  stack: { position: 'absolute', top: space.sm, gap: space.sm, zIndex: 4 },
  right: { right: space.sm },
  // Below the joined zoom buttons: two targets, a divider and the group border.
  pairBelow: { top: space.sm + 2 * size.touch + 3 + space.sm },
  pairSplit: { left: space.sm, top: space.sm + size.touch + space.xs, flexDirection: 'row' },
  group: { borderRadius: radius.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden',
    shadowColor: '#143624', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 6, elevation: 3 },
  divider: { height: 1, backgroundColor: colors.border },
  button: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: colors.primarySoft },
  focus: { outlineStyle: 'solid', outlineWidth: 2, outlineColor: colors.focus, outlineOffset: -2 },
  disabled: { opacity: 0.4 },
  symbol: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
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
