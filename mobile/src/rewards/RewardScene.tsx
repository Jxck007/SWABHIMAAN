import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';

/** The blurred, darkened screen shared by the coin scenes. It never fades itself: a fading parent switches the blur off. */
export function RewardScene({ testID, onBack, children }: { testID: string; onBack: () => void; children: ReactNode }) {
  return <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onBack}>
    <View testID={testID} accessibilityViewIsModal style={styles.root}>
      <BlurView intensity={38} tint="dark" experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined} style={StyleSheet.absoluteFill}/>
      <View style={styles.veil}/>
      {children}
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  veil: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,32,23,.7)' },
});
