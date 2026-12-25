import { useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { LotPhoto } from './LotPhoto';
import { galleryIndex, gallerySwipeDirection } from './gallery-navigation';
import { harvestTheme } from './buyer-data';

type GalleryProps = {
  images?: ImageSourcePropType[];
  fallback: ImageSourcePropType;
  label: string;
  missingLabel: string;
  previousLabel: string;
  nextLabel: string;
  height: number;
  compact?: boolean;
  resizeMode?: 'cover' | 'contain';
  onOpen?: () => void;
  openLabel?: string;
  photoTestID?: string;
  galleryTestID?: string;
  previousTestID?: string;
  nextTestID?: string;
  style?: StyleProp<ViewStyle>;
};

/** A horizontal drag changes the picture; vertical gestures remain available to the containing screen.
 * Buttons are separate from the photo's press target, so a swipe won't accidentally open a lot.
 */
export function LotGallery({
  images, fallback, label, missingLabel, previousLabel, nextLabel, height, compact = false,
  resizeMode = 'contain', onOpen, openLabel, photoTestID, galleryTestID, previousTestID,
  nextTestID, style,
}: GalleryProps) {
  const photos = images?.length ? images : [fallback];
  const [index, setIndex] = useState(0);
  const count = photos.length;
  const active = Math.min(index, count - 1);
  const countRef = useRef(count);
  countRef.current = count;
  const change = (direction: number) => setIndex(current => galleryIndex(current,countRef.current,direction));
  const [drag, setDrag] = useState(0);
  // RN Web can deliver the nested Pressable click after a pointer drag terminates.
  // Reset at the beginning of the next deliberate press, not on release.
  const suppressPressUntil=useRef(0);
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) =>
      countRef.current > 1 && Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.35,
    onPanResponderGrant:()=>{suppressPressUntil.current=Infinity;},
    onPanResponderMove: (_, gesture) => {suppressPressUntil.current=Infinity;setDrag(Math.max(-36, Math.min(36, gesture.dx * .25)));},
    onPanResponderRelease: (_, gesture) => {
      const direction = gallerySwipeDirection(gesture.dx,gesture.dy);
      if(direction) change(direction);
      suppressPressUntil.current=Date.now()+350;
      setDrag(0);
    },
    onPanResponderTerminate: () => {suppressPressUntil.current=Date.now()+350;setDrag(0);},
    onPanResponderTerminationRequest: (_, gesture) => Math.abs(gesture.dy) > Math.abs(gesture.dx),
  })).current;

  const photo = <View style={[styles.photo, { transform: [{ translateX: drag }] }]} pointerEvents="none">
    <LotPhoto testID={photoTestID} source={photos[active] ?? fallback} style={styles.image}
      label={label} missingLabel={missingLabel} resizeMode={resizeMode} />
  </View>;

  const touchStyle = Platform.OS === 'web' ? { touchAction: 'pan-y' } as ViewStyle : undefined;
  return <View testID={galleryTestID} style={[styles.gallery, {height}, style]}>
    <View testID={galleryTestID ? `${galleryTestID}-drag` : undefined}
      style={[styles.photo, touchStyle]} {...pan.panHandlers}>
      {onOpen ? <Pressable accessibilityRole="button" accessibilityLabel={openLabel ?? label}
        style={styles.photo} onPressIn={()=>{suppressPressUntil.current=0;}} onPress={()=>{if(Date.now()>=suppressPressUntil.current)onOpen();}}>{photo}</Pressable> : photo}
    </View>
    {count > 1 && <>
      <View pointerEvents="none" style={styles.counter}>
        <Text accessibilityLiveRegion="polite" style={styles.counterText}>{active + 1} / {count}</Text>
      </View>
      <View pointerEvents="box-none" style={styles.controls}>
        <Pressable testID={previousTestID} accessibilityRole="button" accessibilityLabel={previousLabel}
          onPress={() => change(-1)} style={styles.hit}>
          <View pointerEvents="none" style={[styles.arrow, compact && styles.smallArrow]}><View aria-hidden accessible={false} style={[styles.chevron,compact&&styles.compactChevron,styles.chevronLeft]} /></View>
        </Pressable>
        <Pressable testID={nextTestID} accessibilityRole="button" accessibilityLabel={nextLabel}
          onPress={() => change(1)} style={styles.hit}>
          <View pointerEvents="none" style={[styles.arrow, compact && styles.smallArrow]}><View aria-hidden accessible={false} style={[styles.chevron,compact&&styles.compactChevron,styles.chevronRight]} /></View>
        </Pressable>
      </View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  gallery: { width:'100%', overflow:'hidden', position:'relative', backgroundColor:harvestTheme.surfaceContainer },
  photo: { width:'100%', height:'100%' },
  image: { width:'100%', height:'100%' },
  counter: { position:'absolute', right:8, top:8, backgroundColor:'rgba(17,30,24,.76)', paddingHorizontal:7, paddingVertical:3,borderRadius:999 },
  counterText: { fontFamily:'NotoSans600', fontSize:11, lineHeight:15,color:'#fff' },
  controls: { position:'absolute', left:0,right:0,top:'50%',marginTop:-22,flexDirection:'row',justifyContent:'space-between' },
  hit: { width:44,height:44,alignItems:'center',justifyContent:'center' },
  arrow: { width:40,height:40,borderRadius:20,backgroundColor:'rgba(255,255,255,.94)',alignItems:'center',justifyContent:'center' },
  smallArrow: { width:26,height:26,borderRadius:13 },
  // Draw the chevron rather than relying on a downloadable icon-font glyph.
  chevron:{width:12,height:12,borderTopWidth:2.5,borderRightWidth:2.5,borderColor:harvestTheme.text},
  compactChevron:{width:9,height:9,borderTopWidth:2,borderRightWidth:2},
  chevronLeft:{transform:[{rotate:'-135deg'},{translateX:1},{translateY:-1}]},
  chevronRight:{transform:[{rotate:'45deg'},{translateX:-1},{translateY:1}]},
});
