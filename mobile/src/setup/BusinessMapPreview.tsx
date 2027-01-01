import { type ThemeColors, motion, radius } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles, appearanceColor } from '../ui/theme';
import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { initialCamera } from './BusinessMap-provider';
import { offlineMap } from './BusinessMap-offline';

const TILE = 192;
const ZOOM = 15;
const tileUrl = (x: number, y: number) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${ZOOM}/${y}/${x}`;

/** Tiles that cover a square of the given side, centred on the map's opening position. */
function coveringTiles(side: number) {
  const count = 2 ** ZOOM;
  const latitude = initialCamera.y * Math.PI / 180;
  const centerX = (initialCamera.x + 180) / 360 * count;
  const centerY = (1 - Math.asinh(Math.tan(latitude)) / Math.PI) / 2 * count;
  const reach = side / 2 / TILE;
  const tiles: { key: string; uri: string; left: number; top: number }[] = [];
  for (let x = Math.floor(centerX - reach); x <= Math.floor(centerX + reach); x++)
    for (let y = Math.floor(centerY - reach); y <= Math.floor(centerY + reach); y++)
      tiles.push({ key: x + ':' + y, uri: tileUrl(x, y), left: side / 2 + (x - centerX) * TILE, top: side / 2 + (y - centerY) * TILE });
  return tiles;
}

/** Still picture of the map: plain images, so the form never starts a WebGL map or WebView.
 * The drawn streets stay underneath and remain visible offline or until every tile has loaded. */
export function BusinessMapPreview() {
  const styles = useThemedStyles(createStyles);
  const [side, setSide] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const tiles = useMemo(() => offlineMap || !side ? [] : coveringTiles(side), [side]);
  const ready = tiles.length > 0 && loaded >= tiles.length;
  const opacity = useSharedValue(0);
  useEffect(() => { opacity.value = withTiming(ready ? 1 : 0, { duration: motion.enter, reduceMotion: ReduceMotion.System }); }, [ready, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <View testID="business-map-thumbnail" style={styles.frame} aria-hidden pointerEvents="none"
    onLayout={event => {
      const next = Math.round(event.nativeEvent.layout.width);
      if (next !== side) { setSide(next); setLoaded(0); }
    }}>
    <View style={styles.park} /><View style={styles.water} />
    <View style={[styles.street, styles.main]} /><View style={[styles.street, styles.cross]} />
    <View style={[styles.street, styles.side]} /><View style={[styles.street, styles.side2]} />
    <Animated.View style={[StyleSheet.absoluteFill, fade]}>
      {tiles.map(tile => <Image key={side + ':' + tile.key} source={{ uri: tile.uri }} onLoad={() => setLoaded(value => value + 1)}
        style={[styles.tile, { left: tile.left, top: tile.top }]} />)}
      <Text style={styles.credit}>© Esri</Text>
    </Animated.View>
    <View style={styles.pinShadow} />
    <View style={styles.pin}><View style={styles.dot} /></View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  frame: { width: '100%', aspectRatio: 1, backgroundColor: '#E7ECE1', overflow: 'hidden' },
  tile: { position: 'absolute', width: TILE + 0.5, height: TILE + 0.5 },
  park: { position: 'absolute', width: '36%', height: '30%', top: '8%', right: '6%', backgroundColor: '#D5E4CF', borderRadius: 40, transform: [{ rotate: '-14deg' }] },
  water: { position: 'absolute', width: '16%', height: '150%', left: '10%', top: '-25%', backgroundColor: '#D2E5E3', transform: [{ rotate: '28deg' }] },
  street: { position: 'absolute', backgroundColor: '#FAFBF6' },
  main: { height: 20, width: '130%', left: '-15%', top: '58%', transform: [{ rotate: '-13deg' }] },
  cross: { height: 14, width: '130%', left: '-15%', top: '30%', transform: [{ rotate: '21deg' }] },
  side: { width: 14, height: '140%', left: '30%', top: '-20%', transform: [{ rotate: '10deg' }] },
  side2: { width: 12, height: '140%', right: '24%', top: '-20%', transform: [{ rotate: '-16deg' }] },
  pinShadow: { position: 'absolute', left: '50%', top: '50%', marginLeft: -7, marginTop: -2, width: 14, height: 6, borderRadius: 6, backgroundColor: '#14362452' },
  pin: { position: 'absolute', left: '50%', top: '50%', marginLeft: -16, marginTop: -38, width: 32, height: 32, transform: [{ rotate: '45deg' }],
    borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomLeftRadius: 18, borderBottomRightRadius: 3,
    backgroundColor: colors.primary, borderColor: colors.surface, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: appearanceColor(colors, colors.action, 'onPrimary') },
  credit: { position: 'absolute', right: 0, top: 0, color: colors.secondary, fontSize: 11, lineHeight: 16, paddingHorizontal: 6, paddingVertical: 2,
    backgroundColor: appearanceColor(colors, 'rgba(255,254,247,0.88)', 'surfaceRaised'), borderBottomLeftRadius: radius.control },
});
