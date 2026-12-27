import { Image, StyleSheet, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { radius, space, type } from '../ui/tokens';
import type { Benefits } from './benefits';
import { reviewBillingCopy } from '../billing/review-copy';
import { coinsForPaise } from '../billing/domain';
import { billingCopy } from '../billing/copy';
import { WalletCoin } from '../billing/WalletCoin';
import { profileCopy } from './copy';

const surfaces = {
  membership: require('../../assets/profile/subscription-foil.jpg'),
  muted: require('../../assets/profile/subscription-muted-foil.jpg'),
};
const localeTags = { en: 'en-IN', ta: 'ta-IN', hi: 'hi-IN' };

export function BenefitCard({ account, locale }: {
  account: Benefits; locale: Locale; sample?: boolean;
}) {
  const c = profileCopy[locale], fonts = languageFonts(locale);
  const strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular };
  const plan = account.membership;
  const hasPlan = plan.status !== 'none';
  const active = plan.status === 'active';
  const expired = plan.status === 'expired';
  const muted = hasPlan && !active;

  const status = hasPlan ? c[plan.status] : c.notActive;
  const coinCount = Number.isSafeInteger(account.wallet.availablePaise) && account.wallet.availablePaise >= 0
    ? new Intl.NumberFormat(localeTags[locale]).format(coinsForPaise(account.wallet.availablePaise))
    : null;
  const coinLabel = coinCount !== null
    ? `${coinCount} ${reviewBillingCopy[locale].coins}`
    : billingCopy[locale].balanceMissing;

  const dates = new Intl.DateTimeFormat(localeTags[locale], { dateStyle: 'medium', timeZone: 'UTC' });
  const formatDate = (date?: string) => date && Number.isFinite(Date.parse(date)) ? dates.format(new Date(date)) : '';
  const end = formatDate(plan.expires);
  const dateLine = end ? `${expired ? c.ended : c.end} · ${end}` : '';

  const main = hasPlan ? c.membership : c.none;
  const label = [status, main, dateLine, c.wallet, coinLabel].filter(Boolean).join(' ');

  return (
    <View testID="benefit-card">
      <View
        testID="membership-static-card"
        accessible
        accessibilityLabel={label}
        accessibilityLanguage={locale}
        style={[styles.surface, muted ? styles.inactive : styles.membership]}
      >
        <Image source={surfaces[muted ? 'muted' : 'membership']} resizeMode="cover" accessible={false} style={styles.art} />
        <View style={styles.content} testID="membership-face">
          <View style={styles.topRow}>
            <View
              testID="membership-card-status-wrap"
              style={[
                styles.statusPill,
                active ? styles.statusActive : styles.statusMuted,
              ]}
            >
              {active && <View aria-hidden style={styles.statusDot} />}
              <Text
                testID="membership-card-status"
                style={[styles.statusText, strong, !active && styles.neutral]}
              >
                {status}
              </Text>
            </View>
            <View testID="benefit-card-wallet-coins" style={styles.coinPill}>
              <WalletCoin size={18} testID="benefit-card-wallet-coin" />
              <Text style={[styles.coinText, strong]}>{coinLabel}</Text>
            </View>
          </View>
          <View style={styles.details}>
            <Text style={[styles.title, strong, muted && styles.titleMuted]}>{main}</Text>
            {!!dateLine && (
              <Text testID="membership-card-dates" style={[styles.secondary, regular, muted && styles.neutral]}>
                {dateLine}
              </Text>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    width: '100%',
    minHeight: 132,
    borderRadius: radius.panel,
    overflow: 'hidden',
    position: 'relative',
  },
  membership: { backgroundColor: '#0D3124', borderColor: '#8B7545' },
  inactive: { backgroundColor: '#333333', borderColor: '#777777' },
  art: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  neutral: { color: '#E5E5E5' },
  titleMuted: { color: '#F4F4F4' },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    paddingVertical: space.base,
    gap: space.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexShrink: 1,
  },
  statusActive: {
    backgroundColor: '#C6E94D26',
    borderColor: '#C6E94D88',
  },
  statusMuted: {
    backgroundColor: '#091B1666',
    borderColor: '#FFFFFF2E',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#C6E94D',
  },
  statusText: {
    fontSize: 12,
    lineHeight: 16,
    color: '#EDF5CC',
  },
  coinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#091B1688',
    borderColor: '#F4D88F55',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingLeft: 5,
    paddingRight: 10,
    paddingVertical: 3,
    flexShrink: 0,
  },
  coinText: {
    fontSize: 12,
    lineHeight: 16,
    color: '#FFEDC7',
    fontVariant: ['tabular-nums'],
  },
  details: { gap: 4 },
  title: { ...type.headline, fontSize: 22, lineHeight: 28, color: '#FFFCF0', flexShrink: 1 },
  secondary: { ...type.caption, fontSize: 13, lineHeight: 19, color: '#EDF5CC' },
});
