import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { initialProduceLots } from '../market/buyer-data';
import { MarketLineIcon } from '../market/MarketLineIcon';
import { MarketLotCard } from '../market/MarketLotCard';
import type { Locale } from '../onboarding/copy';
import { AppText } from '../ui/AppText';
import { SecondaryButton } from '../ui/SecondaryButton';
import { useTheme, useThemedStyles } from '../ui/theme';
import { radius, space, type ThemeColors } from '../ui/tokens';
import { narrowWidth, useNarrow } from '../ui/useNarrow';
import { appearanceCopy } from './settings-copy';

function AppearanceOptions<Key extends string>({ label, locale, options, selected, onSelect }: {
  label: string;
  locale: Locale;
  options: Record<Key, string>;
  selected: Key;
  onSelect: (key: Key) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return <View style={styles.group}>
    <AppText locale={locale} variant="label" accessibilityRole="header">{label}</AppText>
    <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {(Object.keys(options) as Key[]).map(key => {
        const active = key === selected;
        return <Pressable key={key} accessibilityRole="radio" accessibilityLanguage={locale}
          accessibilityLabel={options[key]} accessibilityState={{ checked: active, selected: active }}
          onPress={() => onSelect(key)} style={[styles.option, active && styles.selected]}>
          <AppText locale={locale} variant="labelSmall" tone={active ? 'link' : 'default'}>{options[key]}</AppText>
          {active && <MarketLineIcon name="circle-check" color={colors.primary} size={16} />}
        </Pressable>;
      })}
    </View>
  </View>;
}

export function AppearanceSettings({ locale }: { locale: Locale }) {
  const { preference, setPreference, textSize, setTextSize, reset } = useTheme();
  const copy = appearanceCopy[locale];
  const styles = useThemedStyles(createStyles);
  const narrow = useNarrow();
  const [width, setWidth] = useState(0);
  const [message, setMessage] = useState<string>();
  return <View style={styles.group}>
    <AppText locale={locale} variant="label" accessibilityRole="header">{copy.preview}</AppText>
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <MarketLotCard lot={initialProduceLots[0]} locale={locale} compact={narrow || (width > 0 && width < narrowWidth)}
        onOffer={() => setMessage(copy.sample)} />
    </View>
    <AppearanceOptions label={copy.theme} locale={locale} options={copy.themes} selected={preference}
      onSelect={value => { setMessage(undefined); setPreference(value); }} />
    <AppearanceOptions label={copy.textSize} locale={locale} options={copy.sizes} selected={textSize}
      onSelect={value => { setMessage(undefined); setTextSize(value); }} />
    <SecondaryButton label={copy.reset} accessibilityLanguage={locale}
      onPress={() => { reset(); setMessage(copy.resetDone); }} />
    {message && <AppText locale={locale} tone="secondary" accessibilityLiveRegion="polite" accessibilityRole="alert">{message}</AppText>}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  group: { gap: space.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  option: {
    minHeight: 48, minWidth: 48, flexDirection: 'row', alignItems: 'center', gap: space.xs,
    paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.control,
    borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
});
