import type { RefObject } from 'react';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { BrandWordmark } from '../brand/BrandWordmark';
import { AccountIcon, BellIcon, FilterIcon, SearchIcon } from '../market/BuyerIcons';
import type { ProduceCategory } from '../market/category';
import { categoryLabel, marketCopy } from '../market/copy';
import { GreenTail, GreenTop } from '../market/GreenTop';
import { MarketLineIcon } from '../market/MarketLineIcon';
import { marketFixedMetrics } from '../market/MarketLotCard';
import { createMarketStyles } from '../market/market-styles';
import type { Workspace } from '../market/role-business';
import { languageFonts, onboardingCopy, type Locale, type TradingRole } from '../onboarding/copy';
import { TradingModeSwitch } from '../onboarding/TradingModeSwitch';
import { rewardCopy } from '../rewards/reward-copy';
import { NotificationBadge } from '../ui/NotificationBadge';
import { RoleBadge } from '../ui/RoleBadge';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';
import { roleStatusLabel } from '../setup/role-business-copy';
import type { WorkspaceChrome } from './chrome';
import { workspaceCopy } from './copy';

/** Brand, role, notifications and profile: the same bar in every workspace. */
export function BrandBar({ locale, role, active, verified, unread, open, profileTarget, onHome, onBell, onProfile }: {
  locale: Locale; role: TradingRole; active: Workspace; verified: boolean; unread: number;
  /** The search goes on below in the same green. */ open: boolean;
  profileTarget: RefObject<View | null>; onHome: () => void; onBell: () => void; onProfile: () => void;
}) {
  const styles = useThemedStyles(createMarketStyles, locale, marketFixedMetrics), copy = marketCopy[locale], own = workspaceCopy[locale];
  const regular = { fontFamily: languageFonts(locale).regular }, roleLabel = onboardingCopy[locale].roleLabels[active];
  const status = verified ? `${roleLabel}, ${roleStatusLabel(locale, 'verified')}` : roleLabel;
  return <GreenTop open={open}>
    <View style={styles.topInner}>
      <Pressable accessibilityRole="button" accessibilityLabel={`SWABHIMAAN ${status}`} accessibilityHint={own.home} style={styles.brandRow} onPress={onHome}>
        <View style={styles.greenBadge}><RoleBadge testID="workspace-role-art" role={role} size={32} active /></View>
        <View style={styles.brandTextColumn}>
          <BrandWordmark testID="market-brand-wordmark" compact onGreen />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text testID="workspace-active-role" style={[styles.rolePillText, styles.onGreen, regular]}>{roleLabel}</Text>
            {verified && <View testID="workspace-role-verified" aria-hidden><MarketLineIcon name="circle-check" size={14} color="#C6E94D" /></View>}
          </View>
        </View>
      </Pressable>
      <View style={styles.topRightRow}>
        <Pressable testID="market-notifications" accessibilityRole="button" style={styles.bellIconBtn} onPress={onBell}
          accessibilityLabel={unread > 0 ? `${copy.notifications} ${unread > 9 ? '9+' : unread}` : copy.notifications}>
          <NotificationBadge testID="market-notification-badge" count={unread}>
            <View testID="market-notification-surface" pointerEvents="none" aria-hidden style={[styles.topActionSurface, styles.greenSurface]}><BellIcon color="#FFFFFF" /></View>
          </NotificationBadge>
        </Pressable>
        <Pressable ref={profileTarget} testID="market-profile" accessibilityRole="button" accessibilityLabel={rewardCopy[locale].profile} onPress={onProfile} style={styles.profileIconBtn}>
          <View testID="market-profile-surface" pointerEvents="none" aria-hidden style={[styles.topActionSurface, styles.greenSurface]}><AccountIcon color="#FFFFFF" /></View>
        </Pressable>
      </View>
    </View>
  </GreenTop>;
}

const noOutline = Platform.OS === 'web' ? { outlineStyle: 'none' } as object : undefined;

/** The workspace choice and the search. One field for both roles: on Home it opens the search, on Market and Stock it is the search. */
export function SearchTop({ locale, both, active, chrome, input, onMode, onOpen, onQuery, onFocus, onFilter, onSaved, onCategory }: {
  locale: Locale; both: boolean; active: Workspace; chrome: WorkspaceChrome; input: RefObject<TextInput | null>;
  onMode: (mode: Workspace) => void; onOpen: () => void; onQuery: (text: string) => void; onFocus: (focused: boolean) => void;
  onFilter: () => void; onSaved: () => void; onCategory: (category: ProduceCategory) => void;
}) {
  const styles = useThemedStyles(createStyles, locale), { colors, textSize } = useTheme(), copy = marketCopy[locale], own = workspaceCopy[locale];
  const fonts = languageFonts(locale, Platform.OS === 'web'), strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular }, scale = textSize === 'system';
  const [focused, setFocused] = useState(false);
  const focus = (on: boolean) => { setFocused(on); onFocus(on); };
  const field = chrome.search === 'field', searching = field && chrome.query.trim().length > 0, grower = active === 'grower';
  const placeholder = grower ? own.growerSearch : copy.searchPlaceholder, label = grower ? own.growerSearchLabel : copy.searchA11y;
  return <GreenTail>
    {both && <View style={styles.mode}><TradingModeSwitch locale={locale} mode={active} onChange={onMode} compact /></View>}
    {chrome.search !== 'none' && <View style={[styles.searchRow, !(field && chrome.categories) && styles.searchLast]}>
      <View style={[styles.search, field && focused && styles.searchOn]}>
        <SearchIcon color={colors.secondary} />
        <TextInput ref={input} testID={grower ? 'stock-search' : 'market-search'} style={[styles.input, regular, noOutline]} placeholder={placeholder} placeholderTextColor={colors.secondary}
          accessibilityLabel={label} value={field ? chrome.query : ''} onChangeText={onQuery} onFocus={() => focus(true)} onBlur={() => focus(false)}
          aria-hidden={!field} importantForAccessibility={field ? 'auto' : 'no-hide-descendants'} tabIndex={field ? 0 : -1} autoCorrect={false} returnKeyType="search" />
        {field && chrome.query.length > 0 && <Pressable testID="market-search-clear" accessibilityRole="button" accessibilityLabel={own.clear} style={styles.clear}
          onPress={() => { onQuery(''); input.current?.focus(); }}><MarketLineIcon name="close" size={16} color={colors.secondary} /></Pressable>}
        {!field && <Pressable testID="dashboard-search" accessibilityRole="search" accessibilityLabel={label} onPress={onOpen} style={styles.opener} />}
      </View>
      {field && chrome.filterLabel && <Pressable testID="market-filter-button" style={styles.button} accessibilityRole="button" accessibilityLabel={chrome.filterLabel}
        accessibilityState={{ expanded: chrome.filtersOpen }} onPress={onFilter}>
        <FilterIcon color={colors.primary} />{chrome.filtersActive && <View testID="market-filter-active" pointerEvents="none" aria-hidden style={styles.dot} />}
      </Pressable>}
      {field && chrome.savedCount !== undefined && <Pressable testID="market-open-saved" style={styles.button} accessibilityRole="button" accessibilityLabel={`${copy.savedLots} ${chrome.savedCount}`} onPress={onSaved}>
        <MarketLineIcon name="bookmark" size={20} color={colors.primary} />
        {chrome.savedCount > 0 && <View pointerEvents="none" aria-hidden style={styles.badge}><Text allowFontScaling={false} style={styles.badgeText}>{Math.min(chrome.savedCount, 99)}</Text></View>}
      </Pressable>}
    </View>}
    {field && chrome.categories && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.tabs} accessibilityRole="tablist">
      {chrome.categories.map(item => { const on = !searching && item === chrome.category; return <Pressable key={item} testID={`market-tab-${item}`} accessibilityRole="tab" aria-selected={on}
        onPress={() => onCategory(item)} style={styles.tab}>
        <Text allowFontScaling={scale} style={[styles.tabText, strong, on && styles.tabTextOn]}>{categoryLabel(item, locale)}</Text>
        <View style={[styles.tabLine, on && styles.tabLineOn]} />
      </Pressable>; })}
    </ScrollView>}
  </GreenTail>;
}

const createStyles = (colors: ThemeColors) => ({
  mode: { paddingBottom: 8 } as const,
  searchRow: { flexDirection: 'row', gap: 6 } as const,
  searchLast: { marginBottom: 14 } as const,
  search: { flex: 1, minWidth: 0, height: 48, borderRadius: radius.control, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 10, borderWidth: 2, borderColor: colors.surface } as const,
  searchOn: { borderColor: colors.action } as const,
  input: { flex: 1, minWidth: 0, height: 44, fontSize: 14, color: colors.text, paddingVertical: 0 } as const,
  opener: { position: 'absolute', left: -2, right: -2, top: -2, bottom: -2, borderRadius: radius.control } as const,
  clear: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' } as const,
  button: { width: 48, height: 48, borderRadius: radius.control, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' } as const,
  dot: { position: 'absolute', right: 8, top: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary } as const,
  badge: { position: 'absolute', right: 3, top: 3, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' } as const,
  badgeText: { fontFamily: 'Manrope700', fontSize: 11, lineHeight: 14, color: colors.onPrimary } as const,
  tabs: { flexGrow: 1, gap: 4 } as const,
  tab: { flexGrow: 1, minHeight: 48, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' } as const,
  tabText: { fontSize: 14, lineHeight: 20, color: '#DDEBCB' } as const,
  tabTextOn: { color: '#FFFFFF' } as const,
  tabLine: { position: 'absolute', bottom: 5, left: 10, right: 10, height: 3, borderRadius: 2 } as const,
  tabLineOn: { backgroundColor: colors.action } as const,
});
