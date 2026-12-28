import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useMotionPreference } from '../ui/useReducedMotion';
import { PrimaryButton } from '../ui/PrimaryButton';
import { colors, radius, space } from '../ui/tokens';
import { reviewBillingCopy } from './review-copy';
import { envelopeCopy } from './payment-motion-copy';

/** React Native envelope reveal; rendered only for this checkout's confirmed membership activation. */
export function MembershipReveal({ locale, onSave }: { locale: Locale; onSave: () => void }) {
  const c = reviewBillingCopy[locale], copy = envelopeCopy[locale], font = languageFonts(locale), preference = useMotionPreference();
  const [revealed, setRevealed] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const hasRun = useRef(false);

  useEffect(() => {
    if (preference === null || revealed) return;
    if (preference) { progress.setValue(1); setRevealed(true); return; }
    if (hasRun.current) return;
    hasRun.current = true;
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 860, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    });
    const timeout = setTimeout(() => setRevealed(true), 980);
    animation.start(({ finished }) => { if (finished) setRevealed(true); });
    return () => { clearTimeout(timeout); animation.stop(); hasRun.current = false; };
  }, [preference, progress, revealed]);

  const card = <View style={s.card}>
    <Image source={require('../../assets/profile/subscription-foil.jpg')} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false}/>
    <Text style={[s.brand, { fontFamily: font.strong }]}>SWABHIMAAN</Text>
    <Text style={[s.title, { fontFamily: font.strong }]}>{c.card}</Text>
    <Text style={[s.sub, { fontFamily: font.regular }]}>{c.included}</Text>
  </View>;

  return <View testID="membership-gift" style={s.wrap}>
    {revealed ? <>
      <View testID="membership-gift-card" style={s.staticCard} accessibilityLiveRegion="polite">{card}</View>
      <PrimaryButton testID="membership-gift-save" label={c.save} onPress={onSave} labelFontFamily={font.strong}/>
    </> : <>
      <View testID="membership-envelope" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.scene}>
        <Animated.View style={[s.back, { opacity: progress.interpolate({ inputRange: [0, .78, 1], outputRange: [1, 1, 0] }) }]}/>
        <Animated.View style={[s.movingCard, { transform: [{ translateY: progress.interpolate({ inputRange: [0, .34, 1], outputRange: [50, 50, 0] }) }, { scale: progress.interpolate({ inputRange: [0, .34, 1], outputRange: [.72, .72, 1] }) }] }]}>
          {card}
        </Animated.View>
        <Animated.View style={[s.front, { opacity: progress.interpolate({ inputRange: [0, .68, 1], outputRange: [1, 1, 0] }) }]}>
          <View style={s.seamLeft}/><View style={s.seamRight}/>
        </Animated.View>
        <Animated.View style={[s.flap, {
          opacity: progress.interpolate({ inputRange: [0, .32, .7], outputRange: [1, .9, 0], extrapolate: 'clamp' }),
          transform: [{ translateY: progress.interpolate({ inputRange: [0, .34, 1], outputRange: [0, -62, -62] }) },
            { scaleY: progress.interpolate({ inputRange: [0, .17, .34, 1], outputRange: [1, 0, -1, -1] }) }],
        }]}/>
      </View>
      <Text accessibilityLiveRegion="polite" style={[s.loading, { fontFamily: font.regular }]}>{copy}</Text>
    </>}
  </View>;
}

const s = StyleSheet.create({
  wrap: { gap: space.md, alignItems: 'center' },
  staticCard: { width: '100%', maxWidth: 310 },
  scene: { width: '100%', maxWidth: 310, minHeight: 162, paddingBottom: 55, position: 'relative' },
  back: { position: 'absolute', width: 204, height: 105, bottom: 8, alignSelf: 'center', backgroundColor: colors.controlBorder, borderRadius: 14 },
  front: { position: 'absolute', width: 204, height: 66, bottom: 8, alignSelf: 'center', overflow: 'hidden', borderBottomLeftRadius: 14, borderBottomRightRadius: 14, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.controlBorder },
  seamLeft: { position: 'absolute', height: 1, width: 121, left: -8, top: 34, transform: [{ rotate: '33deg' }], backgroundColor: colors.controlBorder },
  seamRight: { position: 'absolute', height: 1, width: 121, right: -8, top: 34, transform: [{ rotate: '-33deg' }], backgroundColor: colors.controlBorder },
  flap: { position: 'absolute', bottom: 43, alignSelf: 'center', width: 0, height: 0, borderLeftWidth: 102, borderRightWidth: 102, borderTopWidth: 66, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: colors.primary },
  movingCard: { width: '100%' },
  card: { width: '100%', minHeight: 118, aspectRatio: 1.75, borderRadius: radius.panel, overflow: 'hidden', padding: space.base, backgroundColor: colors.primary, justifyContent: 'space-between' },
  loading: { color: colors.secondary, textAlign: 'center', fontSize: 14 },
  brand: { color: colors.onPrimary, fontSize: 13 }, title: { color: colors.onPrimary, fontSize: 21 }, sub: { color: colors.onPrimary, fontSize: 13 },
});
