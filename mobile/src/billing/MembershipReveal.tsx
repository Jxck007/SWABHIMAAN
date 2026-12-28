import { BlurView } from 'expo-blur';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View, findNodeHandle, useWindowDimensions } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useMotionPreference } from '../ui/useReducedMotion';
import { PrimaryButton } from '../ui/PrimaryButton';
import { colors, radius, space } from '../ui/tokens';
import { reviewBillingCopy } from './review-copy';
import { envelopeCopy } from './payment-motion-copy';

const nativeDriver = Platform.OS !== 'web';
// React Bits Advent 18 (OpenShaders invitation): 1.1 s rise; hinge 0–30%,
// slide 28–62%, presentation 60–100% of the 2.5 s opening. Native geometry,
// existing SWABHIMAAN artwork, and no DOM, shaders, or account flows.
export function MembershipReveal({ locale, demo, obscured, onSave }: {
  locale: Locale; demo: boolean; obscured: boolean; onSave: () => void;
}) {
  const c = reviewBillingCopy[locale], copy = envelopeCopy[locale], font = languageFonts(locale);
  const preference = useMotionPreference();
  const { width, height, fontScale } = useWindowDimensions();
  const envelopeWidth = Math.min(280, width - 52, height * .48);
  const envelopeHeight = envelopeWidth / 1.533;
  const flapHeight = envelopeHeight * .61;
  const [revealed, setRevealed] = useState(false);
  const [opening, setOpening] = useState(false);
  const backdrop = useRef(new Animated.Value(0)).current;
  const intro = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const cardHeading = useRef<Text>(null);
  const revealNow = preference === true || revealed;
  const canOpen = preference === false && !opening && !revealNow;
  const open = () => { if (canOpen) setOpening(true); };

  useEffect(() => {
    if (preference !== false) return;
    const fade = Animated.timing(backdrop, { toValue: 1, duration: 340, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver });
    const rise = Animated.timing(intro, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver });
    fade.start();
    rise.start();
    const show = setTimeout(() => setOpening(true), 1350);
    return () => { clearTimeout(show); fade.stop(); rise.stop(); };
  }, [backdrop, intro, preference]);
  useEffect(() => {
    if (!opening || preference !== false) return;
    const anim = Animated.timing(progress, { toValue: 1, duration: 2500, easing: Easing.linear, useNativeDriver: nativeDriver });
    const fallback = setTimeout(() => setRevealed(true), 2630);
    anim.start(({ finished }) => { if (finished) setRevealed(true); });
    return () => { clearTimeout(fallback); anim.stop(); };
  }, [opening, preference, progress]);
  useEffect(() => {
    if (!revealNow || obscured || Platform.OS === 'web') return;
    const node = findNodeHandle(cardHeading.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, [revealNow, obscured]);

  const card = (illustrative: boolean) => <View style={s.card}>
    <Image source={require('../../assets/profile/subscription-foil.jpg')} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false}/>
    <Text style={[s.brand, { fontFamily: font.strong }]}>SWABHIMAAN</Text>
    <Text ref={illustrative?undefined:cardHeading} accessibilityRole={illustrative?undefined:'header'} style={[s.title, { fontFamily: font.strong }]}>{c.card}</Text>
    <Text style={[s.sub, { fontFamily: font.regular }]}>{c.included}</Text>
  </View>;
  const triangle = { borderLeftWidth: envelopeWidth / 2, borderRightWidth: envelopeWidth / 2 };
  const pocketHeight = envelopeHeight * .64;
  return <View style={s.stage} testID="membership-gift" accessibilityViewIsModal={!obscured}
    accessibilityElementsHidden={obscured} importantForAccessibility={obscured?'no-hide-descendants':'yes'}
    role="dialog" aria-modal={!obscured} aria-hidden={obscured} accessibilityLabel={c.card} pointerEvents={obscured?'none':'auto'}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: preference===false?backdrop:1 }]}>
      <BlurView testID="membership-gift-blur" tint="dark" intensity={38}
        experimentalBlurMethod={Platform.OS==='android'?'dimezisBlurView':undefined} style={StyleSheet.absoluteFill}/>
      <View style={s.shade}/>
    </Animated.View>
    {revealNow ? <View style={s.revealed}>
      {demo&&<Text style={[s.note,{fontFamily:font.regular}]}>{c.review}</Text>}
      <View testID="membership-gift-card" accessibilityLiveRegion="polite">{card(false)}</View>
      <PrimaryButton testID="membership-gift-save" label={c.save} onPress={onSave} labelFontFamily={font.strong} accessibilityLanguage={locale}/>
    </View> : preference===false ? <View style={s.scene}>
      <Animated.View testID="membership-envelope" style={[s.envelopeScene, { width: envelopeWidth, height: envelopeHeight,
        opacity:intro.interpolate({inputRange:[0,.45,1],outputRange:[0,1,1]}),
        transform:[{translateY:intro.interpolate({inputRange:[0,1],outputRange:[34,0]})},{scale:intro.interpolate({inputRange:[0,1],outputRange:[.94,1]})}],
      }]}>
        <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[s.envelopeLayer,{opacity:progress.interpolate({inputRange:[0,.62,1],outputRange:[1,1,0]}),
            transform:[{translateY:progress.interpolate({inputRange:[0,.28,.62,1],outputRange:[0,0,30,60]})},
              {scale:progress.interpolate({inputRange:[0,.62,1],outputRange:[1,1,.89]})}]}]}>
          <View style={s.liner}/>
          <Animated.View style={[s.linerFlap,triangle,{borderBottomWidth:flapHeight,
            transform:[{perspective:690},{rotateX:progress.interpolate({inputRange:[0,.12,.31,1],outputRange:['-90deg','-90deg','0deg','0deg']})}],
            opacity:progress.interpolate({inputRange:[0,.1,.2,1],outputRange:[0,0,1,1]})}]}/>
        </Animated.View>
        <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[s.risingCard, { width: envelopeWidth * .87, opacity:progress.interpolate({inputRange:[0,.32,.4,1],outputRange:[0,0,1,1]}),
            transform:[{translateY:progress.interpolate({inputRange:[0,.28,.62,1],outputRange:[40,40,-59,-3]})},
              {scale:progress.interpolate({inputRange:[0,.4,1],outputRange:[.97,.97,1.12]})}] }]}>
          {card(true)}
        </Animated.View>
        <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[s.envelopeLayer,{opacity:progress.interpolate({inputRange:[0,.62,1],outputRange:[1,1,0]}),
            transform:[{translateY:progress.interpolate({inputRange:[0,.28,.62,1],outputRange:[0,0,30,60]})},
              {scale:progress.interpolate({inputRange:[0,.62,1],outputRange:[1,1,.89]})}]}]}>
          <View style={s.pocket}>
            <View style={[s.sideLeft,{ borderLeftWidth:envelopeWidth,borderBottomWidth:envelopeHeight }]}/>
            <View style={[s.sideRight,{ borderRightWidth:envelopeWidth,borderBottomWidth:envelopeHeight }]}/>
            <View style={[s.fold, triangle, { borderBottomWidth:pocketHeight }]}/>
          </View>
          <Animated.View style={[s.hinge,{height:flapHeight,opacity:progress.interpolate({inputRange:[0,.17,.21,1],outputRange:[1,1,0,0]}),
            transform:[{perspective:690},{rotateX:progress.interpolate({inputRange:[0,.29,1],outputRange:['0deg','-150deg','-150deg']})}]}]}>
            <View style={[s.flapShadow,triangle,{borderTopWidth:flapHeight+2}]}/>
            <View style={[s.flap,triangle,{borderTopWidth:flapHeight}]}/>
            <View style={s.seal}><Text style={s.sealMark}>S</Text></View>
          </Animated.View>
        </Animated.View>
        {!opening&&<Pressable testID="membership-envelope-open" accessibilityRole="button" accessibilityLabel={copy.open}
          style={StyleSheet.absoluteFill} onPress={open}/>}
      </Animated.View>
      <Text accessibilityLiveRegion="polite" style={[s.note,s.hint,{ maxWidth:width-44, fontFamily:font.regular,marginTop: fontScale>1.2?49:57 }]}>
        {opening?copy.opening:copy.open}
      </Text>
    </View> : null}
  </View>;
}

const paper = '#F5F1EA';
const s = StyleSheet.create({
  stage: { ...StyleSheet.absoluteFillObject, zIndex: 1, alignItems:'center', justifyContent:'center', padding:space.xl },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor:'rgba(12,16,16,.58)' },
  scene: { alignItems:'center', justifyContent:'center', width:'100%' },
  envelopeScene: { position:'relative' },
  envelopeLayer: { ...StyleSheet.absoluteFillObject },
  liner: { ...StyleSheet.absoluteFillObject, borderRadius:12, backgroundColor:'#D5CCC1',
    shadowColor:'#000', shadowOffset:{width:0,height:18}, shadowOpacity:.33, shadowRadius:19, elevation:10 },
  linerFlap: { position:'absolute', bottom:'100%', borderLeftColor:'transparent',borderRightColor:'transparent',borderBottomColor:'#E4DBCE', transformOrigin:'50% 100%', width:0, height:0 },
  pocket: { ...StyleSheet.absoluteFillObject, backgroundColor:'transparent', borderRadius:12, overflow:'hidden' },
  sideLeft: { position:'absolute', bottom:0,left:0,borderLeftColor:'#E7DED2',borderBottomColor:'transparent',width:0,height:0 },
  sideRight: { position:'absolute', bottom:0,right:0,borderRightColor:'#EDE6DA',borderBottomColor:'transparent',width:0,height:0 },
  fold: { position:'absolute',bottom:0,width:0,height:0,borderLeftColor:'transparent',borderRightColor:'transparent',borderBottomColor:paper },
  hinge: { position:'absolute',top:0,left:0,right:0,transformOrigin:'50% 0%' },
  flap: { position:'absolute',top:0,width:0,height:0,borderLeftColor:'transparent',borderRightColor:'transparent',borderTopColor:paper },
  flapShadow: { position:'absolute',top:1,width:0,height:0,borderLeftColor:'transparent',borderRightColor:'transparent',borderTopColor:'#C8BCAF' },
  seal: { position:'absolute', width:30,height:30,borderRadius:15,bottom:-9,alignSelf:'center',alignItems:'center',justifyContent:'center',backgroundColor:'#D2C1A7',borderWidth:1,borderColor:'#C5B498' },
  sealMark:{color:'#554632',fontWeight:'700',fontSize:13},
  risingCard: { position:'absolute',top:10,alignSelf:'center' },
  revealed: { width:'100%', maxWidth:310, gap:space.md },
  card: { width:'100%',minHeight:119,aspectRatio:1.75,borderRadius:radius.panel,overflow:'hidden',padding:space.base,backgroundColor:colors.primary,justifyContent:'space-between' },
  note: { color:'#FFFEF7',textAlign:'center',fontSize:14 },
  hint: { opacity:.91, minHeight:20 },
  brand: { color:colors.onPrimary,fontSize:13 }, title: { color:colors.onPrimary,fontSize:21 }, sub: { color:colors.onPrimary,fontSize:13 },
});
