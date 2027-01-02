import type { ThemeColors } from '../ui/tokens';
import { ThemedText as Text, useTheme, useThemedStyles, appearanceColor } from '../ui/theme';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { Locale } from '../onboarding/copy';
import { AppText } from '../ui/AppText';
import { RubberSegment } from '../ui/RubberSegment';
import { MarketLineIcon } from './MarketLineIcon';
import { getHarvestTheme } from './buyer-data';

export type MarketTabId = 'dashboard' | 'market' | 'bids';

const GLIDE_EASE = Easing.bezier(0.22, 1, 0.36, 1);

type TabMeta = {
  id: MarketTabId;
  label: string;
  icon: 'home' | 'store' | 'package' | 'file-text';
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  badge?: number;
};

export function MarketBottomNav({
  activeTab,
  onSelect,
  width,
  dashboardLabel,
  marketLabel,
  offersLabel,
  offersText,
  activeCount,
  activeCountLabel,
  locale,
  reduceMotion,
  middleIcon = 'store',
}: {
  activeTab: MarketTabId;
  onSelect: (tab: MarketTabId) => void;
  width: number;
  dashboardLabel: string;
  marketLabel: string;
  offersLabel: string;
  offersText: string;
  activeCount: number;
  activeCountLabel: string;
  /** Tab labels use the language's own tab size; a long word wraps to a second line instead of shrinking. */
  locale: Locale;
  reduceMotion: boolean;
  /** A grower's middle tab is Stock. */
  middleIcon?: 'store' | 'package';
}) {
  const { colors } = useTheme();
  const harvestTheme = getHarvestTheme(colors);
  const styles = useThemedStyles(createStyles);
  const tabs: TabMeta[] = [
    { id: 'dashboard', label: dashboardLabel, icon: 'home', accessibilityLabel: dashboardLabel },
    { id: 'market', label: marketLabel, icon: middleIcon, accessibilityLabel: marketLabel },
    {
      id: 'bids',
      label: offersText,
      icon: 'file-text',
      testID: 'market-bids-tab',
      accessibilityLabel: Platform.OS === 'web' ? undefined : offersLabel,
      accessibilityHint: `${activeCount} ${activeCountLabel}`,
      badge: activeCount > 0 ? activeCount : undefined,
    },
  ];

  return (
    <View style={[styles.bottomNavWrap, { width: Math.min(Math.max(width - 28, 0), 672) }]} testID="floating-market-nav">
      <RubberSegment
        items={tabs.map(tab => ({
          value: tab.id,
          label: tab.label,
          testID: tab.testID,
          accessibilityLabel: tab.accessibilityLabel,
          accessibilityHint: tab.accessibilityHint,
          render: active => (
            <View style={styles.slotContent}>
              <NavTabIcon
                icon={tab.icon}
                size={21}
                active={active}
                badge={tab.badge}
                reduceMotion={reduceMotion}
              />
              <AppText variant="tab" locale={locale} numberOfLines={2} tone="inherit" style={[styles.navLabel, active && styles.navLabelActive]}>
                {tab.label}
              </AppText>
            </View>
          ),
        }))}
        value={activeTab}
        onChange={val => onSelect(val as MarketTabId)}
        trackColor={harvestTheme.surface}
        thumbColor={harvestTheme.softMint}
        thumbBorderColor={appearanceColor(colors, "rgba(22, 74, 49, 0.10)", 'border')}
        textColor={harvestTheme.muted}
        activeTextColor={harvestTheme.onSoftMint}
        size="md"
        radius={24}
        inset={5}
        equalSlots
        stretch={100}
        squash={3}
        speed={1}
        glide={75}
        draggable
        reduceMotion={reduceMotion}
        indicatorTestID="market-nav-indicator"
      />
    </View>
  );
}

function NavTabIcon({
  icon,
  size,
  active,
  badge,
  reduceMotion,
}: {
  icon: 'home' | 'store' | 'package' | 'file-text';
  size: number;
  active: boolean;
  badge?: number;
  reduceMotion: boolean;
}) {
  const { colors } = useTheme();
  const harvestTheme = getHarvestTheme(colors);
  const styles = useThemedStyles(createStyles);
  const scale = useSharedValue(active ? 1 : 0.93);
  useEffect(() => {
    scale.value = reduceMotion
      ? 1
      : withTiming(active ? 1 : 0.93, {
          duration: 180,
          easing: GLIDE_EASE,
          reduceMotion: ReduceMotion.System,
        });
  }, [active, reduceMotion, scale]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.navIconWrap, iconStyle]}>
      <MarketLineIcon
        name={icon}
        size={size}
        color={active ? harvestTheme.onSoftMint : harvestTheme.muted}
      />
      {badge !== undefined && (
        <View style={styles.navBadge} aria-hidden importantForAccessibility="no-hide-descendants">
          <Text style={styles.navBadgeText}>{badge}</Text>
        </View>
      )}
    </Animated.View>
  );
}

const createStyles = (colors: ThemeColors) => {
  const harvestTheme = getHarvestTheme(colors);
  return StyleSheet.create({
  bottomNavWrap: {
    alignSelf: 'center',
    marginBottom: 12,
    flexShrink: 0,
  },
  slotContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  navIconWrap: {
    position: 'relative',
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBadge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: harvestTheme.primaryContainer,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBadgeText: {
    fontFamily: 'NotoSans600',
    fontSize: 10,
    color: colors.onPrimary,
  },
  navLabel: {
    textAlign: 'center',
    paddingHorizontal: 2,
    color: harvestTheme.muted,
  },
  navLabelActive: {
    color: harvestTheme.onSoftMint,
  },
});
};
