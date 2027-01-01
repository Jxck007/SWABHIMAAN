import type { PropsWithChildren } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { appearanceColor, useTheme } from '../ui/theme';
import { lightColors, type ThemeColors } from '../ui/tokens';

export const greenTopColor = (colors: ThemeColors) => appearanceColor(colors, lightColors.primary, 'membershipBase');

/** The forest top. It also covers the status bar above the safe area. `open` leaves the lower edge straight, for a `GreenTail` below it. */
export function GreenTop({ children, open = false }: PropsWithChildren<{ open?: boolean }>) {
  const { colors } = useTheme(), { top } = useSafeAreaInsets(), backgroundColor = greenTopColor(colors);
  return <View style={{ zIndex: 1 }}>
    <StatusBar style="light" />
    <View style={{ position: 'absolute', left: 0, right: 0, top: -top, height: top + 1, backgroundColor }} />
    <GreenTail open={open}>{children}</GreenTail>
  </View>;
}

/** The rest of the green top when it scrolls away with the page. */
export function GreenTail({ children, open = false }: PropsWithChildren<{ open?: boolean }>) {
  const { colors } = useTheme(), corner = open ? 0 : 24;
  return <View style={{ backgroundColor: greenTopColor(colors), borderBottomLeftRadius: corner, borderBottomRightRadius: corner, paddingHorizontal: 12, paddingTop: 8 }}>
    <View style={{ width: '100%', maxWidth: 1128, alignSelf: 'center' }}>{children}</View>
  </View>;
}
