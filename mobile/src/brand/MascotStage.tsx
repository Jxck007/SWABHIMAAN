import type { PropsWithChildren } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { MascotGuideProps } from './mascot-types';

type Props = Pick<MascotGuideProps, 'size' | 'label' | 'fallback'> & { active?: boolean };

export function MascotStage({
  size, label = 'SWABHIMAAN apple mascot', fallback = require('../../assets/mascot-fallback.png'),
  active, children,
}: PropsWithChildren<Props>) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}
      testID="mascot-guide" pointerEvents="none" style={[styles.stage, { width: size, height: size }]}>
      <Image accessible={false} importantForAccessibility="no" testID="mascot-fallback"
        source={fallback} resizeMode="contain" style={[styles.layer, active && styles.hidden]} />
      {children}
    </View>
  );
}

export const mascotLayerStyle = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
}).fill;

const styles = StyleSheet.create({
  stage: { alignSelf: 'center', maxWidth: '100%' },
  layer: mascotLayerStyle,
  hidden: { opacity: 0 },
});
