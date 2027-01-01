import { StyleSheet, Text, View } from 'react-native';
import { welcomeCopy } from './copy';
import { useTheme } from '../ui/theme';
import { colors } from '../ui/tokens';

export function BrandWordmark({ testID,compact=false }: { testID: string;compact?:boolean }) {
  const { scheme } = useTheme();
  return <View style={[styles.mark, scheme === 'dark' && styles.plate]}>
    <View pointerEvents="none" aria-hidden accessible={false} importantForAccessibility="no-hide-descendants" style={[styles.sprout, scheme === 'dark' && styles.sproutOnPlate]}>
      <View style={[styles.leaf, styles.left]} />
      <View style={[styles.leaf, styles.right]} />
    </View>
    <Text testID={testID} maxFontSizeMultiplier={1.22} style={[styles.word,compact&&styles.compactWord]}>{welcomeCopy.brand}</Text>
  </View>;
}
const styles = StyleSheet.create({
  mark: { position: 'relative', alignSelf: 'center', alignItems: 'center' },
  // The logo keeps its own colours, so in the dark theme it gets a light ground that also holds the leaf.
  plate: { backgroundColor: colors.canvas, borderRadius: 8, paddingHorizontal: 6, paddingTop: 10 },
  sproutOnPlate: { top: 2 },
  word: { fontFamily: 'Manrope700', color: colors.primary, fontSize: 19, lineHeight: 25, letterSpacing: 0.35, textAlign: 'center' },
  compactWord:{fontSize:16,lineHeight:22,letterSpacing:.15},
  sprout: { position: 'absolute', width: 18, height: 12, left: '50%', marginLeft: 6, top: -8 },
  leaf: { position: 'absolute', width: 7, height: 10, backgroundColor: '#2F815C', borderTopLeftRadius: 6, borderBottomRightRadius: 6 },
  left: { left: 2, top: 3, transform: [{ rotate: '-44deg' }] },
  right: { left: 9, top: 0, height: 13, transform: [{ rotate: '30deg' }] },
});
