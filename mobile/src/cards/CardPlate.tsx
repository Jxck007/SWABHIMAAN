import { useState, type ReactNode } from 'react';
import { Image, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { space } from '../ui/tokens';

/** Parts of a plate, top to bottom, as fractions of its height. Plain parts may stretch. */
type Band = { to: number; stretch?: boolean };
const plates = {
  membership: { art: require('../../assets/cards/membership.webp') as number, ratio: 1108 / 700, bands: [{ to: 0.28 }, { to: 0.5, stretch: true }, { to: 1 }] as Band[] },
  'membership-yearly': { art: require('../../assets/cards/membership-yearly.webp') as number, ratio: 1108 / 700, bands: [{ to: 0.28 }, { to: 0.5, stretch: true }, { to: 1 }] as Band[] },
  'membership-muted': { art: require('../../assets/cards/membership-muted.webp') as number, ratio: 1108 / 700, bands: [{ to: 0.28 }, { to: 0.5, stretch: true }, { to: 1 }] as Band[] },
  wallet: { art: require('../../assets/cards/wallet.webp') as number, ratio: 1092 / 700, bands: [{ to: 0.32 }, { to: 0.7, stretch: true }, { to: 1 }] as Band[] },
  voucher: { art: require('../../assets/cards/voucher.webp') as number, ratio: 1070 / 581, bands: [{ to: 0.2 }, { to: 0.34, stretch: true }, { to: 0.68 }, { to: 0.8, stretch: true }, { to: 1 }] as Band[] },
  'voucher-muted': { art: require('../../assets/cards/voucher-muted.webp') as number, ratio: 1070 / 581, bands: [{ to: 0.2 }, { to: 0.34, stretch: true }, { to: 0.68 }, { to: 0.8, stretch: true }, { to: 1 }] as Band[] },
};
export type PlateName = keyof typeof plates;
export const plateRatio = (name: PlateName) => plates[name].ratio;
export const emblem = {
  color: require('../../assets/cards/emblem.png') as number,
  gold: require('../../assets/cards/emblem-gold.png') as number,
};

/** The app's own apple mark. Decorative: the card says who it belongs to in text. */
export function Emblem({ gold = false, height }: { gold?: boolean; height: number }) {
  return <Image source={gold ? emblem.gold : emblem.color} accessible={false} aria-hidden importantForAccessibility="no" fadeDuration={0}
    resizeMode="contain" style={{ height, width: height * 452 / 512, flexShrink: 0 }}/>;
}

/**
 * A physical card: its artwork keeps the printed proportions, and when larger text or
 * a longer language needs room only the plain bands grow, so nothing is squashed.
 */
export function CardPlate({ name, width, children, testID, minHeight = 0, onHeight }: {
  name: PlateName; width: number; children: ReactNode; testID?: string; minHeight?: number; onHeight?: (height: number) => void;
}) {
  const { art, ratio, bands } = plates[name], natural = width / ratio;
  const [height, setHeight] = useState(natural);
  const measure = (event: LayoutChangeEvent) => { const next = event.nativeEvent.layout.height; setHeight(now => Math.abs(now - next) < 0.5 ? now : next); onHeight?.(next); };
  const extra = Math.max(0, height - natural), picture = { source: art, accessible: false, fadeDuration: 0 } as const;
  // Each band runs one pixel under the next, so rounding never shows a seam.
  let parts: ReactNode = <Image {...picture} resizeMode="stretch" style={{ width, height: Math.max(height, natural) }}/>;
  if (extra > 1) {
    const plain = bands.reduce((sum, band, i) => band.stretch ? sum + band.to - (bands[i - 1]?.to ?? 0) : sum, 0);
    const grow = 1 + extra / (plain * natural);
    let top = 0;
    parts = bands.map((band, i) => {
      const from = bands[i - 1]?.to ?? 0, scale = band.stretch ? grow : 1, start = Math.round(top);
      top += (band.to - from) * natural * scale;
      const end = i === bands.length - 1 ? height : Math.round(top);
      return <View key={band.to} style={{ position: 'absolute', left: 0, top: start, width, height: end - start + (i === bands.length - 1 ? 0 : 1), overflow: 'hidden' }}>
        <Image {...picture} resizeMode="stretch" style={{ width, height: natural * scale, marginTop: -from * natural * scale }}/>
      </View>;
    });
  }
  return <View testID={testID} onLayout={measure} style={{ width, minHeight: Math.max(natural, minHeight) }}>
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>{parts}</View>
    {children}
  </View>;
}

/** Cards fill the width they are given. The first guess avoids a jump before layout. */
export function MeasuredCard({ width, children }: { width?: number; children: (width: number) => ReactNode }) {
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  if (width) return <>{children(width)}</>;
  return <View style={styles.fill} onLayout={event => { const next = Math.floor(event.nativeEvent.layout.width); setMeasured(now => now === next ? now : next); }}>
    <View style={styles.center}>{children(Math.min(420, measured || Math.max(240, window.width - space.xl * 2)))}</View>
  </View>;
}
const styles = StyleSheet.create({ fill: { alignSelf: 'stretch' }, center: { alignItems: 'center' } });
