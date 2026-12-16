import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import { space } from './tokens';

export function OnboardingFooter({ children }: PropsWithChildren) {
  return <View testID="onboarding-footer" style={styles.actions}>{children}</View>;
}

const styles = StyleSheet.create({ actions: { gap: space.md } });
