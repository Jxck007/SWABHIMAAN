import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { colors, radius, space } from '../ui/tokens';
import { languageFonts, type Locale } from '../onboarding/copy';
import { localizeBuyerSystemText } from './system-copy';

const copy = {
  en: { title: 'Notifications', close: 'Close', markRead: 'Mark all as read', empty: 'No notifications yet', unread: 'Unread' },
  ta: { title: 'அறிவிப்புகள்', close: 'மூடு', markRead: 'அனைத்தையும் படித்ததாகக் குறி', empty: 'இன்னும் அறிவிப்புகள் இல்லை', unread: 'படிக்காதது' },
  hi: { title: 'सूचनाएँ', close: 'बंद करें', markRead: 'सभी को पढ़ा हुआ चिह्नित करें', empty: 'अभी कोई सूचना नहीं', unread: 'अपठित' },
} as const;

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
  const font=languageFonts(locale);
  if(locale==='en')return <Text style={[styles.detail,{fontFamily:font.regular}]}>{text}</Text>;
  // Product names are often still Latin while quantities and status text are
  // localized. Separate script runs so a script-specific font never falls
  // back to a browser's unrelated serif default for an English name.
  const runs=text.split(/([\u0B80-\u0BFF]+|[\u0900-\u097F]+)/u).filter(Boolean);
  return <Text style={[styles.detail,{fontFamily:font.regular}]}>{runs.map((run,index)=><Text key={index} style={{fontFamily:/[\u0B80-\u0BFF\u0900-\u097F]/u.test(run)?font.regular:'NotoSans400'}}>{run}</Text>)}</Text>;
}

export function BuyerNotificationsSheet({ locale, notifications, closing, onClose, onClosed, onMarkRead }: {
  locale: Locale;
  notifications: { id: string; title: string; detail: string; time: string; read: boolean }[];
  closing: boolean;
  onClose: () => void;
  onClosed: () => void;
  onMarkRead: () => void;
}) {
  const c = copy[locale];
  const fonts = languageFonts(locale);
  const regular = { fontFamily: fonts.regular };
  const strong = { fontFamily: fonts.strong };
  const hasUnread = notifications.some(item => !item.read);

  return (
    <AppBottomSheet locale={locale} title={c.title} closeLabel={c.close} onClose={onClose} stableRatio={0.62}
      billingMotion={{ closing, onClosed, contentKey: 'notifications' }}>
      <View testID="buyer-notification-list" style={styles.list}>
        {hasUnread && (
          <Pressable testID="notification-mark-read" accessibilityRole="button" onPress={onMarkRead}
            style={({ pressed }) => [styles.markRead, pressed && styles.pressed]}>
            <Text style={[strong,styles.markReadText]}>{c.markRead}</Text>
          </Pressable>
        )}
        {notifications.length === 0 ? (
          <Text style={[regular,styles.empty]}>{c.empty}</Text>
        ) : notifications.map(item => (
          <View testID={item.read ? 'notification-read' : 'notification-unread'} key={item.id}
            style={[styles.item, !item.read && styles.unread]}>
            <Text style={[strong,styles.title]}>{localizeBuyerSystemText(item.title,locale)}</Text>
            <ScriptDetail text={localizedDetail(item.detail,locale)} locale={locale} />
            <View style={styles.metadata}>
              <Text style={[regular,styles.time]}>{localizeBuyerSystemText(item.time,locale)}</Text>
              {!item.read && <Text style={[strong,styles.unreadLabel]}>{c.unread}</Text>}
            </View>
          </View>
        ))}
      </View>
    </AppBottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  markRead: { alignSelf: 'flex-end', justifyContent:'center', minHeight:48, minWidth:48, paddingHorizontal:space.sm, borderRadius:radius.control, maxWidth:'100%' },
  pressed: { backgroundColor:colors.primarySoft },
  markReadText: { color:colors.primary, fontSize:14, lineHeight:21, textAlign:'right' },
  empty: { color:colors.secondary, fontSize:16, lineHeight:24, textAlign:'center', paddingVertical:space.xxl },
  item: { backgroundColor:colors.surface, borderColor:colors.border, borderRadius:radius.control, borderWidth:1, padding:space.md, gap:space.xs },
  unread: { backgroundColor:colors.primarySoft, borderColor:colors.primary },
  title: { color:colors.text, fontSize:16, lineHeight:24 },
  detail: { color:colors.secondary, fontSize:14, lineHeight:21 },
  metadata: { flexDirection:'row', flexWrap:'wrap', alignItems:'center', justifyContent:'space-between', gap:space.xs },
  time: { color:colors.secondary, fontSize:13, lineHeight:20 },
  unreadLabel: { color:colors.primary, fontSize:13, lineHeight:20 },
});
