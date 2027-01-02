import type { ThemeColors } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles, appearanceColor } from '../ui/theme';
import { useEffect, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { LotPhoto } from './LotPhoto';
import { galleryIndex, gallerySwipeDirection } from './gallery-navigation';
import { getHarvestTheme } from './buyer-data';

type GalleryProps = {
  images?: ImageSourcePropType[];
  fallback: ImageSourcePropType;
  label: string;
  missingLabel: string;
  previousLabel: string;
  nextLabel: string;
  height: number;
  compact?: boolean;
  /** Off where the photo is too small for two arrows: it still swipes, and the opened lot has the arrows. */
  arrows?: boolean;
  resizeMode?: 'cover' | 'contain';
  onOpen?: () => void;
  openLabel?: string;
  photoTestID?: string;
  galleryTestID?: string;
  previousTestID?: string;
  nextTestID?: string;
  style?: StyleProp<ViewStyle>;
  /** Lets the parent bring back the picture the buyer was on. */
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
};

/** A horizontal drag changes the picture; vertical gestures remain available to the containing screen.
 * Buttons are separate from the photo's press target, so a swipe won't accidentally open a lot.
 */
export function LotGallery({
  images, fallback, label, missingLabel, previousLabel, nextLabel, height, compact = false, arrows = true,
  resizeMode = 'contain', onOpen, openLabel, photoTestID, galleryTestID, previousTestID,
  nextTestID, style, initialIndex = 0, onIndexChange,
}: GalleryProps) {
  const styles = useThemedStyles(createStyles);
  const photos = images?.length ? images : [fallback];
  const [index, setIndex] = useState(initialIndex);
  const count = photos.length;
  const active = Math.min(index, count - 1);
  const countRef = useRef(count);
  countRef.current = count;
  const change = (direction: number) => setIndex(current => galleryIndex(current,countRef.current,direction));
  const report = useRef(onIndexChange); report.current = onIndexChange;
  useEffect(() => { report.current?.(active); }, [active]);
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

  const webDrag=useRef<View>(null);
  // On web, pointer tracking is attached to the bounded image region. A compact
  // listing leaves a clean center to drag; horizontal swipe must not become a
  // nested photo tap or collide with the 48dp arrow targets.
  useEffect(()=>{
    if(Platform.OS!=='web')return;
    const el=webDrag.current as unknown as HTMLElement|null;if(!el)return;
    let start:{id:number;x:number;y:number;dragging:boolean}|null=null;
    const down=(event:PointerEvent)=>{if(event.button!==0&&event.pointerType==='mouse')return;start={id:event.pointerId,x:event.clientX,y:event.clientY,dragging:false};};
    const move=(event:PointerEvent)=>{if(!start||event.pointerId!==start.id||countRef.current<=1)return;const dx=event.clientX-start.x,dy=event.clientY-start.y;if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.35){start.dragging=true;suppressPressUntil.current=Infinity;try{el.setPointerCapture(event.pointerId);}catch{/* pointer may have ended */}setDrag(Math.max(-24,Math.min(24,dx*.25)));}};
    const end=(event:PointerEvent)=>{if(!start||event.pointerId!==start.id)return;const direction=gallerySwipeDirection(event.clientX-start.x,event.clientY-start.y);if(direction&&countRef.current>1){change(direction);suppressPressUntil.current=Date.now()+350;}else if(start.dragging){suppressPressUntil.current=Date.now()+350;}start=null;setDrag(0);};
    const cancel=()=>{if(start?.dragging)suppressPressUntil.current=Date.now()+350;start=null;setDrag(0);};
    el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',cancel);
    return()=>{el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',cancel);};
  // The callback only uses the stable functional index setter and count ref.
  },[]);
  const photo = <View style={[styles.photo, { transform: [{ translateX: drag }] }]} pointerEvents="none">
    <LotPhoto testID={photoTestID} source={photos[active] ?? fallback} style={styles.image}
      label={label} missingLabel={missingLabel} resizeMode={resizeMode} />
  </View>;

  const touchStyle = Platform.OS === 'web' ? { touchAction: 'pan-y' } as ViewStyle : undefined;
  return <View testID={galleryTestID} style={[styles.gallery, {height}, style]}>
    <View ref={webDrag} testID={galleryTestID ? `${galleryTestID}-drag` : undefined}
      style={[styles.photo, touchStyle]} {...(Platform.OS==='web'?{}:pan.panHandlers)}>
      {onOpen ? <Pressable accessibilityRole="button" accessibilityLabel={openLabel ?? label}
        style={styles.photo} onPressIn={()=>{suppressPressUntil.current=0;}} onPress={()=>{if(Date.now()>=suppressPressUntil.current)onOpen();}}>{photo}</Pressable> : photo}
    </View>
    {count > 1 && <>
      <View pointerEvents="none" style={styles.counter}>
        <Text accessibilityLiveRegion="polite" style={styles.counterText}>{active + 1} / {count}</Text>
      </View>
      {arrows && <View pointerEvents="box-none" style={[styles.controls,compact&&styles.compactControls]}>
        <Pressable testID={previousTestID} accessibilityRole="button" accessibilityLabel={previousLabel}
          onPress={() => change(-1)} style={[styles.hit,compact&&styles.compactHit,compact&&styles.compactHitLeft]}>
          <View pointerEvents="none" style={[styles.arrow, compact && styles.smallArrow]}><View aria-hidden accessible={false} style={[styles.chevron,compact&&styles.compactChevron,styles.chevronLeft]} /></View>
        </Pressable>
        <Pressable testID={nextTestID} accessibilityRole="button" accessibilityLabel={nextLabel}
          onPress={() => change(1)} style={[styles.hit,compact&&styles.compactHit,compact&&styles.compactHitRight]}>
          <View pointerEvents="none" style={[styles.arrow, compact && styles.smallArrow]}><View aria-hidden accessible={false} style={[styles.chevron,compact&&styles.compactChevron,styles.chevronRight]} /></View>
        </Pressable>
      </View>}
    </>}
  </View>;
}

const createStyles = (colors: ThemeColors) => {
  const harvestTheme = getHarvestTheme(colors);
  return StyleSheet.create({
  gallery: { width:'100%', overflow:'hidden', position:'relative', backgroundColor:harvestTheme.surfaceContainer },
  photo: { width:'100%', height:'100%' },
  image: { width:'100%', height:'100%' },
  counter: { position:'absolute', left:8, bottom:6, backgroundColor:appearanceColor(colors, 'rgba(17,30,24,.76)', 'scrim'), paddingHorizontal:7, paddingVertical:3,borderRadius:999 },
  counterText: { fontFamily:'NotoSans600', fontSize:11, lineHeight:15,color:'#fff' },
  controls: { position:'absolute', left:0,right:0,top:'50%',marginTop:-24,flexDirection:'row',justifyContent:'space-between' },
  compactControls:{top:'50%',marginTop:-24},
  hit: { width:48,height:48,alignItems:'center',justifyContent:'center' },
  // 48 dp even on the small card gallery; the drawn arrow stays small.
  compactHit: { width:48,height:48 },
  compactHitLeft: { alignItems:'flex-start', paddingLeft:4 },
  compactHitRight: { alignItems:'flex-end', paddingRight:4 },
  arrow: { width:40,height:40,borderRadius:20,backgroundColor:appearanceColor(colors, 'rgba(255,255,255,.94)', 'surfaceRaised'),alignItems:'center',justifyContent:'center' },
  smallArrow: { width:24,height:24,borderRadius:12,backgroundColor:appearanceColor(colors, 'rgba(255,255,255,.88)', 'surfaceRaised') },
  // Draw the chevron rather than relying on a downloadable icon-font glyph.
  chevron:{width:12,height:12,borderTopWidth:2.5,borderRightWidth:2.5,borderColor:harvestTheme.text},
  compactChevron:{width:9,height:9,borderTopWidth:2,borderRightWidth:2},
  chevronLeft:{transform:[{rotate:'-135deg'},{translateX:1},{translateY:-1}]},
  chevronRight:{transform:[{rotate:'45deg'},{translateX:-1},{translateY:1}]},
});
};
