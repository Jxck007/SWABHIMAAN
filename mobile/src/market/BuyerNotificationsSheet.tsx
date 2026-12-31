import { type ThemeColors, radius, space } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles, useTheme, appearanceColor } from '../ui/theme';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { useNarrow } from '../ui/useNarrow';
import { languageFonts, type Locale } from '../onboarding/copy';
import { localizeBuyerSystemText } from './system-copy';
import { BellIcon } from './BuyerIcons';
import { RowSkeleton } from '../ui/Skeleton';
import { RollingLabel } from '../ui/RollingLabel';

const copy = {
  en: { title: 'Notifications', close: 'Close', markRead: 'Mark all as read', caughtUp: 'All caught up', empty: 'No notifications yet', emptySub: 'Updates on your offers and deals will show here.', unread: 'Unread', unreadCount: (n: number) => `${n} unread` },
  ta: { title: 'அறிவிப்புகள்', close: 'மூடு', markRead: 'அனைத்தையும் படித்ததாகக் குறி', caughtUp: 'அனைத்தும் படிக்கப்பட்டன', empty: 'இன்னும் அறிவிப்புகள் இல்லை', emptySub: 'உங்கள் ஏலம் மற்றும் ஒப்பந்த புதுப்பிப்புகள் இங்கே வரும்.', unread: 'படிக்காதது', unreadCount: (n: number) => `${n} படிக்காதது` },
  hi: { title: 'सूचनाएँ', close: 'बंद करें', markRead: 'सभी को पढ़ा हुआ चिह्नित करें', caughtUp: 'सभी सूचनाएँ पढ़ लीं', empty: 'अभी कोई सूचना नहीं', emptySub: 'आपकी बोलियों और सौदों के अपडेट यहाँ दिखेंगे।', unread: 'अपठित', unreadCount: (n: number) => `${n} अपठित` },
} as const;

type NoticeKind = 'counter' | 'accepted' | 'rejected' | 'expired' | 'general';

function classifyNotice(title: string): NoticeKind {
  if (/counter/i.test(title)) return 'counter';
  if (/accept|deal|approved/i.test(title)) return 'accepted';
  if (/reject|withdraw|declin/i.test(title)) return 'rejected';
  if (/expir/i.test(title)) return 'expired';
  return 'general';
}

const badgePalette = (colors: ThemeColors) => ({
  counter: { bg: colors.pendingSurface, fg: colors.pendingText, glyph: '⇄' },
  accepted: { bg: appearanceColor(colors, '#DCF0D9', 'primarySoft'), fg: colors.primary, glyph: '✓' },
  rejected: { bg: colors.dangerSoft, fg: colors.danger, glyph: '×' },
  expired: { bg: appearanceColor(colors, '#ECEEE4', 'primarySoft'), fg: colors.secondary, glyph: '⏱' },
  general: { bg: colors.primarySoft, fg: colors.primary, glyph: '•' },
});

function localizedDetail(text: string, locale: Locale) {
  const localized = localizeBuyerSystemText(text,locale);
  if (locale === 'en') return localized;
  const t = (ta: string, hi: string) => locale === 'ta' ? ta : hi;
  return localized
    .replace(/12h window ended/g,t('12 மணி நேர காலம் முடிந்தது','12 घंटे की अवधि समाप्त'))
    .replace(/ is no longer active\.$/,t(' இப்போது செயலில் இல்லை.',' अब सक्रिय नहीं है।'))
    .replace(/\b(?:Kg|kg)\b/g,t('கிலோ','किलो'))
    .replace(/\bbox\b/g,t('பெட்டி','बक्सा'));
}

function ScriptDetail({text,locale}:{text:string;locale:Locale}) {
  const styles = useThemedStyles(createStyles);
  const font=languageFonts(locale);
  if(locale==='en')return <Text style={[styles.detail,{fontFamily:font.regular}]}>{text}</Text>;
  const runs=text.split(/([\u0B80-\u0BFF]+|[\u0900-\u097F]+)/u).filter(Boolean);
  return <Text style={[styles.detail,{fontFamily:font.regular}]}>{runs.map((run,index)=><Text key={index} style={{fontFamily:/[\u0B80-\u0BFF\u0900-\u097F]/u.test(run)?font.regular:'NotoSans400'}}>{run}</Text>)}</Text>;
}

export function BuyerNotificationsSheet({ locale, notifications, loading, closing, onClose, onClosed, onMarkRead }: {
  /** Saved notifications are still being read from the device. */
  loading: boolean;
  locale: Locale;
  notifications: { id: string; title: string; detail: string; time: string; read: boolean }[];
  closing: boolean;
  onClose: () => void;
  onClosed: () => void;
  onMarkRead: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const narrow = useNarrow();
  const c = copy[locale];
  const fonts = languageFonts(locale);
  const regular = { fontFamily: fonts.regular };
  const strong = { fontFamily: fonts.strong };
  const badges = badgePalette(colors);
  const unreadCount = notifications.reduce((acc, item) => acc + (item.read ? 0 : 1), 0);

  return (
    <AppBottomSheet locale={locale} title={c.title} closeLabel={c.close} onClose={onClose} stableRatio={0.62}
      billingMotion={{ closing, onClosed, contentKey: 'notifications' }}>
      <View testID="buyer-notification-list" style={styles.list}>
        {!loading && notifications.length > 0 && (
          <View style={styles.toolbar}>
            <View testID="notification-count" accessibilityLiveRegion="polite" style={styles.countPill}>
              {unreadCount > 0 ? <View style={styles.countDot} aria-hidden /> : <View style={styles.tick} aria-hidden />}
              <RollingLabel text={unreadCount > 0 ? c.unreadCount(unreadCount) : c.caughtUp} style={[strong, styles.countText]} />
            </View>
            {unreadCount > 0 && <Pressable testID="notification-mark-read" accessibilityRole="button" onPress={onMarkRead}
              style={({ pressed }) => [styles.markRead, pressed && styles.pressed]}>
              <Text style={[strong, styles.markReadText]}>{c.markRead}</Text>
            </Pressable>}
          </View>
        )}
        {loading ? (
          <View testID="notification-skeleton" accessible accessibilityLabel={c.title} accessibilityState={{ busy: true }} style={styles.cards}>
            {[0, 1, 2].map(order => <RowSkeleton key={order} order={order} />)}
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.emptyWrap}>
            <View style={styles.emptyIcon} aria-hidden>
              <BellIcon color={colors.primary} />
            </View>
            <Text style={[strong, styles.emptyTitle]}>{c.empty}</Text>
            <Text style={[regular, styles.emptySub]}>{c.emptySub}</Text>
          </View>
        ) : (
          <View style={styles.cards}>
            {notifications.map(item => {
              const kind = classifyNotice(item.title);
              const badge = badges[kind];
              return (
                <View testID={item.read ? 'notification-read' : 'notification-unread'} key={item.id}
                  style={[styles.item, narrow && styles.itemNarrow, !item.read && styles.unread]}>
                  <View style={[styles.iconBadge, narrow && styles.iconNarrow, { backgroundColor: badge.bg }]} aria-hidden importantForAccessibility="no-hide-descendants">
                    <Text style={[styles.iconGlyph, { color: badge.fg }]}>{badge.glyph}</Text>
                  </View>
                  <View style={styles.itemBody}>
                    <View style={styles.topRow}>
                      <View style={styles.titleWrap}>
                        {!item.read && (
                          <View style={styles.unreadDot} aria-hidden />
                        )}
                        <Text style={[strong, styles.title, item.read && styles.titleRead]} numberOfLines={2}>
                          {localizeBuyerSystemText(item.title, locale)}
                        </Text>
                      </View>
                      <Text style={[regular, styles.time]}>{localizeBuyerSystemText(item.time, locale)}</Text>
                    </View>
                    <ScriptDetail text={localizedDetail(item.detail, locale)} locale={locale} />
                    {!item.read && Platform.OS === 'web' && (
                      <Text style={styles.srOnly}>{c.unread}</Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </AppBottomSheet>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  list: { gap: space.sm, paddingBottom: space.sm },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    flexWrap: 'wrap',
    minHeight: 57,
    paddingBottom: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  tick: { width: 6, height: 10, marginRight: 2, borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.primary, transform: [{ translateY: -1 }, { rotate: '45deg' }] },
  countDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  countText: { fontSize: 12, lineHeight: 16, color: colors.primary },
  markRead: {
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 1,
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: space.sm,
    borderRadius: radius.control,
  },
  pressed: { backgroundColor: colors.primarySoft },
  markReadText: { color: colors.primary, fontSize: 14, lineHeight: 20, textAlign: 'right' },
  cards: { gap: 10, paddingTop: 2 },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.panel,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  itemNarrow: { padding: 12, gap: 10 },
  iconNarrow: { width: 32, height: 32, borderRadius: 11 },
  unread: {
    backgroundColor: appearanceColor(colors, '#F3F8DE', 'primarySoft'),
    borderColor: appearanceColor(colors, 'rgba(22, 74, 49, 0.22)', 'controlBorder'),
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  iconGlyph: { fontSize: 16, lineHeight: 20, fontWeight: '700' },
  itemBody: { flex: 1, minWidth: 0, gap: 4 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    // A long Tamil or Hindi title keeps the row; the time moves under it.
    flexWrap: 'wrap',
    columnGap: space.sm,
  },
  titleWrap: { flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  unreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary, flexShrink: 0 },
  title: { color: colors.text, fontSize: 15, lineHeight: 21, flexShrink: 1 },
  titleRead: { color: colors.text },
  detail: { color: colors.secondary, fontSize: 13.5, lineHeight: 20 },
  time: { color: colors.secondary, fontSize: 12, lineHeight: 18, flexShrink: 0, fontVariant: ['tabular-nums'], paddingTop: 1 },
  emptyWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: space.xxl, gap: space.xs },
  emptyIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { color: colors.text, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  emptySub: { color: colors.secondary, fontSize: 13.5, lineHeight: 20, textAlign: 'center', maxWidth: 260 },
  srOnly: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
