import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MarketLineIcon } from './MarketLineIcon';
import { harvestTheme } from './buyer-data';

export type MarketTabId = 'dashboard' | 'market' | 'bids';

const PILL_WIDTH = 54;
const PILL_HEIGHT = 26;
const GLIDE_EASE = Easing.bezier(0.22, 1, 0.36, 1);

type TabMeta = {
  id: MarketTabId;
  label: string;
  icon: 'home' | 'store' | 'file-text';
  iconSize: number;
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
  strongFont,
  reduceMotion,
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
  strongFont: TextStyle;
  reduceMotion: boolean;
}) {
  const [innerWidth, setInnerWidth] = useState(0);
  const tabs: TabMeta[] = [
    { id: 'dashboard', label: dashboardLabel, icon: 'home', iconSize: 21, accessibilityLabel: dashboardLabel },
    { id: 'market', label: marketLabel, icon: 'store', iconSize: 21, accessibilityLabel: marketLabel },
    {
      id: 'bids',
      label: offersText,
      icon: 'file-text',
      iconSize: 24,
      testID: 'market-bids-tab',
      accessibilityLabel: Platform.OS === 'web' ? undefined : offersLabel,
      accessibilityHint: `${activeCount} ${activeCountLabel}`,
      badge: activeCount > 0 ? activeCount : undefined,
    },
  ];

  const activeIndex = Math.max(0, tabs.findIndex(tab => tab.id === activeTab));
  const pillX = useSharedValue(0);
  const pillOpacity = useSharedValue(0);

  useEffect(() => {
    if (innerWidth <= 0) return;
    const slotW = innerWidth / tabs.length;
    const targetX = slotW * activeIndex + (slotW - PILL_WIDTH) / 2;
    if (pillOpacity.value === 0 || reduceMotion) {
      pillX.value = targetX;
      pillOpacity.value = 1;
      return;
    }
    pillX.value = withTiming(targetX, {
      duration: 240,
      easing: GLIDE_EASE,
      reduceMotion: ReduceMotion.System,
    });
  }, [activeIndex, innerWidth, pillOpacity, pillX, reduceMotion, tabs.length]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: pillOpacity.value,
    transform: [{ translateX: pillX.value }],
  }));

  return (
    <View style={[styles.bottomNav, { width: Math.min(Math.max(width - 28, 0), 672) }]} testID="floating-market-nav">
      <View
        style={styles.bottomNavInner}
        onLayout={event => setInnerWidth(event.nativeEvent.layout.width)}
      >
        <Animated.View
          pointerEvents="none"
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          testID="market-nav-indicator"
          style={[styles.slidingPillSlot, indicatorStyle]}
        >
          <View style={styles.slidingPill} />
          <Text style={[styles.navLabel, strongFont, styles.hiddenSpacer]} numberOfLines={1}>
            {tabs[activeIndex]?.label ?? ' '}
          </Text>
        </Animated.View>
        {tabs.map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              testID={tab.testID}
              accessibilityRole="button"
              accessibilityLabel={tab.accessibilityLabel}
              accessibilityHint={tab.accessibilityHint}
              accessibilityState={{ selected: isActive }}
              onPress={() => onSelect(tab.id)}
              style={({ pressed }) => [
                styles.navItem,
                pressed && !reduceMotion && styles.navItemPressed,
              ]}
            >
              <NavTabIcon
                icon={tab.icon}
                size={tab.iconSize}
                active={isActive}
                badge={tab.badge}
                reduceMotion={reduceMotion}
              />
              <Text style={[styles.navLabel, strongFont, isActive && styles.navLabelActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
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
  icon: 'home' | 'store' | 'file-text';
  size: number;
  active: boolean;
  badge?: number;
  reduceMotion: boolean;
}) {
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
    <Animated.View style={[styles.navIconWrap, styles.navIconCapsule, iconStyle]}>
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

const styles = StyleSheet.create({
  bottomNav: {
    alignSelf: 'center',
    marginBottom: 12,
    alignItems: 'stretch',
    backgroundColor: harvestTheme.surface,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    borderRadius: 24,
    paddingHorizontal: 8,
    paddingVertical: 5,
    shadowColor: '#143624',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 3,
    flexShrink: 0,
    minHeight: 64,
  },
  bottomNavInner: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 672,
  },
  slidingPillSlot: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: PILL_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  slidingPill: {
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    borderRadius: 16,
    backgroundColor: harvestTheme.softMint,
  },
  hiddenSpacer: {
    opacity: 0,
  },
  navItem: {
    flex: 1,
    minWidth: 48,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 2,
    paddingHorizontal: 1,
  },
  navItemPressed: {
    transform: [{ scale: 0.95 }],
  },
  navIconWrap: {
    position: 'relative',
  },
  navIconCapsule: {
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  navBadge: {
    position: 'absolute',
    top: -4,
    right: 0,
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
    color: '#ffffff',
  },
  navLabel: {
    textAlign: 'center',
    paddingHorizontal: 2,
    fontFamily: 'NotoSans600',
    fontSize: 11,
    color: harvestTheme.muted,
  },
  navLabelActive: {
    color: harvestTheme.onSoftMint,
  },
});
