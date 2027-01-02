import { StyleSheet, Text, View } from 'react-native';
import { welcomeCopy } from './copy';
import { useTheme } from '../ui/theme';
import { colors, darkColors } from '../ui/tokens';

export function BrandWordmark({ testID,compact=false,onGreen=false }: { testID: string;compact?:boolean;onGreen?:boolean }) {
  const dark = useTheme().scheme === 'dark', leaf = [styles.leaf, (dark||onGreen) && styles.leafDark];
  return <View style={styles.mark}>
    <View pointerEvents="none" aria-hidden accessible={false} importantForAccessibility="no-hide-descendants" style={[styles.sprout,compact&&styles.compactSprout]}>
      <View style={[leaf, styles.left]} />
      <View style={[leaf, styles.right]} />
    </View>
    <Text testID={testID} maxFontSizeMultiplier={1.22} style={[styles.word,compact&&styles.compactWord,dark&&styles.wordDark,onGreen&&styles.wordOnGreen]}>{welcomeCopy.brand}</Text>
  </View>;
}
const styles = StyleSheet.create({
  mark: { position: 'relative', alignSelf: 'center', alignItems: 'center' },
  word: { fontFamily: 'Manrope700', color: colors.primary, fontSize: 19, lineHeight: 25, letterSpacing: 0.35, textAlign: 'center' },
  wordDark: { color: darkColors.text },
  wordOnGreen: { color: '#FFFFFF' },
  compactWord:{fontSize:16,lineHeight:22,letterSpacing:.15},
  sprout: { position: 'absolute', width: 18, height: 12, left: '50%', marginLeft: 6, top: -8 },
  compactSprout:{marginLeft:3.6,top:-7,transform:[{scale:16/19}]},
  leaf: { position: 'absolute', width: 7, height: 10, backgroundColor: '#2F815C', borderTopLeftRadius: 6, borderBottomRightRadius: 6 },
  leafDark: { backgroundColor: darkColors.action },
  left: { left: 2, top: 3, transform: [{ rotate: '-44deg' }] },
  right: { left: 9, top: 0, height: 13, transform: [{ rotate: '30deg' }] },
});
