import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { colors } from '../ui/tokens';

const poses = {
  // Holding a basket of produce: nothing saved or no bids yet.
  basket: require('../../assets/onboarding-fresh/mascot-buyer.webp'),
  // Looking at a phone: no messages yet.
  phone: require('../../assets/onboarding-fresh/mascot-phone.webp'),
  // Jumping with joy: an offer went out or a deal was accepted.
  cheer: require('../../assets/onboarding-fresh/mascot-confirmed.webp'),
} as const satisfies Record<string, ImageSourcePropType>;

export type StatePose = keyof typeof poses;

/**
 * The small mascot used only for empty and happy moments, following the brand rule:
 * small, one size, never on forms or verification tiles. Decorative, so screen readers skip it.
 */
export function StateMascot({ pose, size = 88, testID }: { pose: StatePose; size?: number; testID?: string }) {
  return <View testID={testID ?? 'state-mascot-' + pose} aria-hidden accessible={false} importantForAccessibility="no-hide-descendants"
    pointerEvents="none" style={[styles.stage, { width: size, height: size }]}>
    <View style={[styles.shadow, { width: size * 0.56 }]} />
    <Image source={poses[pose]} resizeMode="contain" accessible={false} fadeDuration={0} style={styles.art} />
  </View>;
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'flex-end', alignSelf: 'center' },
  shadow: { position: 'absolute', bottom: 1, height: 7, borderRadius: 999, backgroundColor: colors.text, opacity: 0.08 },
  art: { width: '100%', height: '100%' },
});
