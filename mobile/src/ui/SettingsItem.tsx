import { type ThemeColors, motion, radius, space } from './tokens';
import { useTheme, useThemedStyles } from './theme';
import { Children, Fragment, useState, type ComponentProps, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { MarketLineIcon } from '../market/MarketLineIcon';
import { type Locale } from '../onboarding/copy';
import { AppText } from './AppText';

const press = { duration: motion.press, reduceMotion: ReduceMotion.System };

/** Native port of shadcn's Item: media, title, description and a trailing action. */
export function SettingsItem({ icon, title, description, status, value, plain = false, onPress, locale, testID }: {
  icon: ComponentProps<typeof MarketLineIcon>['name']; title: string; description?: string;
  /** The current choice, shown at the end of a one-line row. */ value?: string;
  /** A bare icon with no tile behind it. */ plain?: boolean;
  /** A short state such as Ready. */
  status?: string; /** Left out, the row only informs and is not a button. */ onPress?: () => void; locale: Locale; testID: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);
  const active = useSharedValue(0);
  const wash = useAnimatedStyle(() => ({ opacity: active.value }));
  const media = useAnimatedStyle(() => ({ transform: [{ scale: 1 - active.value * 0.06 }] }));
  const nudge = useAnimatedStyle(() => ({ transform: [{ translateX: active.value * 3 }] }));
  const spoken = [title, value, description, status].filter(Boolean).join(', ');
  const inside = <>
      <Animated.View style={[styles.media, plain && styles.mediaPlain, media]}><MarketLineIcon name={icon} size={20} color={colors.primary} /></Animated.View>
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <AppText variant="bodySmall" weight="strong" locale={locale} style={styles.titleGrow}>{title}</AppText>
          {!!status && <StatusPill locale={locale} label={status} />}
        </View>
        {!!description && <AppText variant="caption" tone="secondary" locale={locale}>{description}</AppText>}
      </View>
      {!!value && <AppText variant="caption" tone="secondary" locale={locale} style={styles.value}>{value}</AppText>}
  </>;
  if (!onPress) return <View testID={testID} accessible accessibilityLanguage={locale} accessibilityLabel={spoken} style={styles.item}>{inside}</View>;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLanguage={locale}
      accessibilityLabel={spoken} onPress={onPress}
      onPressIn={() => { active.value = withTiming(1, press); }} onPressOut={() => { active.value = withTiming(0, press); }}
      onFocus={event => setFocused(Platform.OS !== 'web' || !!(event.target as unknown as HTMLElement)?.matches?.(':focus-visible'))}
      onBlur={() => setFocused(false)} style={[styles.item, plain && styles.itemPlain, focused && styles.focused]}>
      <Animated.View pointerEvents="none" aria-hidden style={[styles.wash, wash]} />
      {inside}
      <Animated.View aria-hidden style={nudge}><View style={styles.chevron} /></Animated.View>
    </Pressable>
  );
}

export function StatusPill({ locale, label }: { locale: Locale; label: string }) {
  const styles = useThemedStyles(createStyles);
  return <AppText variant="caption" weight="strong" tone="link" locale={locale} maxFontSizeMultiplier={1.5} style={styles.pill}>{label}</AppText>;
}

/** Items share one panel, with separators only between them. */
export function SettingsItemGroup({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.group}>
    {Children.toArray(children).map((child, index) => <Fragment key={index}>
      {index > 0 && <View aria-hidden style={styles.separator} />}{child}
    </Fragment>)}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  group: { backgroundColor: colors.surface, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  itemPlain: { minHeight: 52, paddingVertical: space.sm }, mediaPlain: { width: 24, height: 24, backgroundColor: 'transparent' }, value: { maxWidth: '45%', textAlign: 'right' },
  item: { minHeight: 64, paddingVertical: space.md, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md },
  wash: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.primarySoft },
  media: { width: 36, height: 36, borderRadius: radius.control, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  content: { flex: 1, minWidth: 0, gap: 1 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: 2 },
  titleGrow: { flexGrow: 1, flexShrink: 1 },
  pill: { backgroundColor: colors.primarySoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden', flexShrink: 0 },
  separator: { height: 1, backgroundColor: colors.border, marginLeft: space.md + 36 + space.md },
  chevron: { width: 8, height: 8, borderTopWidth: 1.5, borderRightWidth: 1.5, borderColor: colors.primary, transform: [{ rotate: '45deg' }], marginRight: 5 },
  focused: { outlineColor: colors.focus, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: -2, borderRadius: radius.panel },
});
