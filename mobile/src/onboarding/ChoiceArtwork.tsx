import { Image, type ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../ui/tokens';
import { languageFonts, type Locale } from './copy';

export type Artwork = { kind: 'letter'; text: string } | { kind: 'icon'; source: ImageSourcePropType };

export function ChoiceArtwork({ artwork, locale, selected }: { artwork: Artwork; locale: Locale; selected: boolean }) {
  const letter = artwork.kind === 'letter';
  return (
    <View testID="choice-artwork" pointerEvents="none" accessible={false} aria-hidden
      importantForAccessibility="no-hide-descendants" style={[styles.slot, !letter && styles.tradeSlot, letter && styles.badge, letter && selected && styles.badgeOn]}>
      {letter ? <Text allowFontScaling={false} style={[styles.letter, { fontFamily: languageFonts(locale).strong }]}>{artwork.text}</Text>
        : <Image testID="choice-trade-icon" source={artwork.source} resizeMode="contain" style={styles.illustration} accessible={false} />}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { width: 30, height: 30, flexShrink: 0, justifyContent: 'center', alignItems: 'center' },
  tradeSlot: { width: 48, height: 48 },
  badge: { backgroundColor: colors.primarySoft, borderRadius: radius.control - 4 },
  badgeOn: { backgroundColor: colors.surface },
  letter: { fontSize: 17, lineHeight: 22, color: colors.primary, textAlign: 'center' },
  illustration: { width: 42, height: 42 },
});
