import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { languageFonts, type Locale } from '../onboarding/copy';
import { envelopeArt } from '../rewards/reward-art';
import { useMotionPreference } from '../ui/useReducedMotion';
import { PrimaryButton } from '../ui/PrimaryButton';
import { colors, radius, size, space } from '../ui/tokens';
import { reviewBillingCopy } from './review-copy';
import { WalletCoin } from './WalletCoin';

const CARD_RATIO = 1.75, ENVELOPE_RATIO = 640 / 410, FLAP_RATIO = 640 / 262;
const OPEN_MS = 2100;
/** Progress of one beat of the opening, in milliseconds, eased at both ends. */
function beat(ms: number, from: number, to: number) {
  'worklet';
  const k = Math.min(1, Math.max(0, (ms - from) / (to - from)));
  return k * k * (3 - 2 * k);
}

/**
 * The paid membership arrives in a sealed envelope: the flap lifts, the foil
 * card slides out, then comes forward while the envelope sinks behind it.
 * Layered native views; the choreography follows React Bits' Advent day 18.
 */
export function MembershipReveal({ locale, expires, onSave }: { locale: Locale; expires?: string; onSave: () => void }) {
  const c = reviewBillingCopy[locale], font = languageFonts(locale);
  const preference = useMotionPreference(), reduced = preference !== false;
  const { width, height } = useWindowDimensions();
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'revealed'>('sealed');
  const time = useSharedValue(0), float = useSharedValue(0), shine = useSharedValue(0);
  const fallback = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Everything is laid out from the width of the card at rest.
  const cardWidth = Math.min(318, width - 48, Math.max(220, (height * 0.65 - 230) * CARD_RATIO));
  const cardHeight = cardWidth / CARD_RATIO;
  // Tamil and Hindi names are longer: keep them on one line, whole.
  const roomy = cardWidth >= 300, titleSize = locale === 'en' ? 21 : roomy ? 18 : 16;
  const envelope = cardWidth * 0.78, envelopeHeight = envelope / ENVELOPE_RATIO, flapHeight = envelope / FLAP_RATIO;
  const stageHeight = cardHeight + (height < 700 ? 44 : 74);
  const envelopeTop = Math.min(flapHeight * 0.92, stageHeight - envelopeHeight);
  const inside = (envelope * 0.9) / cardWidth;
  const tucked = envelopeTop + envelopeHeight * 0.07 - (cardHeight * (1 - inside)) / 2;
  const sunk = stageHeight - envelopeHeight * 0.62 - envelopeTop;

  const reveal = useCallback(() => {
    clearTimeout(fallback.current);
    setPhase(current => {
      if (current !== 'revealed') AccessibilityInfo.announceForAccessibility(`${c.card}. ${c.included}`);
      return 'revealed';
    });
  }, [c]);
  useEffect(() => {
    if (preference === true) { time.value = OPEN_MS; float.value = 0; shine.value = 0; reveal(); }
    else if (preference === false) float.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [preference, float, reveal, shine, time]);
  useEffect(() => () => clearTimeout(fallback.current), []);
  const open = () => {
    if (phase !== 'sealed' || preference === null) return;
    if (reduced) { time.value = OPEN_MS; reveal(); return; }
    setPhase('opening');
    float.value = withTiming(0, { duration: 160 });
    time.value = withTiming(OPEN_MS, { duration: OPEN_MS, easing: Easing.linear }, finished => { if (finished) runOnJS(reveal)(); });
    shine.value = withDelay(1700, withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 1 })));
    // The card is already paid for: a stalled animation must never hide it.
    fallback.current = setTimeout(() => { time.value = OPEN_MS; reveal(); }, OPEN_MS + 700);
  };

  const envelopeStyle = useAnimatedStyle(() => {
    const drop = beat(time.value, 620, 1500);
    return { transform: [{ translateY: drop * sunk - float.value * 5 }, { scale: 1 - drop * 0.06 }] };
  });
  const closedFlap = useAnimatedStyle(() => {
    const turn = beat(time.value, 60, 620) * 180;
    return { opacity: turn < 90 ? 1 : 0, transform: [{ perspective: 900 }, { rotateX: `${-Math.min(90, turn)}deg` }] };
  });
  const openFlap = useAnimatedStyle(() => {
    const turn = beat(time.value, 60, 620) * 180;
    return { opacity: turn >= 90 ? 1 : 0, transform: [{ perspective: 900 }, { rotateX: `${Math.max(0, 180 - turn)}deg` }] };
  });
  const frontLayer = useAnimatedStyle(() => ({ zIndex: time.value < 1230 ? 3 : 1 }));
  const cardStyle = useAnimatedStyle(() => {
    const rise = beat(time.value, 520, 1240), settle = beat(time.value, 1210, 1900), drop = beat(time.value, 620, 1500);
    // Clear the pocket completely before the card is allowed in front of it.
    const clear = tucked - cardHeight * inside * 0.98;
    return { transform: [
      { translateY: interpolate(settle, [0, 1], [interpolate(rise, [0, 1], [tucked, clear + drop * sunk * 0.4]), 0]) - (1 - rise) * float.value * 5 },
      { scale: interpolate(settle, [0, 1], [inside, 1]) }, { rotate: `${Math.sin(settle * Math.PI) * -2.5}deg` },
    ] };
  });
  const shineStyle = useAnimatedStyle(() => ({ opacity: shine.value > 0 && shine.value < 1 ? 1 : 0,
    transform: [{ translateX: interpolate(shine.value, [0, 1], [-cardWidth * 0.5, cardWidth * 1.2]) }, { rotate: '18deg' }] }));

  const envelopeBox = { width: envelope, height: envelopeHeight, top: envelopeTop, left: (cardWidth - envelope) / 2 };
  const fill = { width: envelope, height: envelopeHeight };
  const revealed = phase === 'revealed';
  return <View testID="membership-gift" style={styles.wrap}>
    <View style={{ width: cardWidth, height: stageHeight }}>
      <Animated.View pointerEvents="none" style={[styles.layer, envelopeBox, envelopeStyle, styles.behind]}>
        <Animated.View style={[styles.flap, { width: envelope, height: flapHeight, bottom: envelopeHeight - 1, transformOrigin: 'bottom' }, openFlap]}>
          <Image source={envelopeArt.flapOpen} fadeDuration={0} accessible={false} style={styles.fill}/>
        </Animated.View>
        <Image source={envelopeArt.back} fadeDuration={0} accessible={false} style={fill}/>
      </Animated.View>
      <Animated.View testID="membership-gift-card" aria-hidden={!revealed} importantForAccessibility={revealed ? 'auto' : 'no-hide-descendants'}
        accessible={revealed} accessibilityLabel={[c.card, c.included, expires].filter(Boolean).join('. ')}
        style={[styles.card, { width: cardWidth, height: cardHeight }, cardStyle]}>
        <Image source={require('../../assets/profile/subscription-foil.jpg')} style={[StyleSheet.absoluteFill, styles.fill]} resizeMode="cover" accessible={false}/>
        <Animated.View pointerEvents="none" style={[styles.shine, { height: cardHeight * 1.6, top: -cardHeight * 0.3 }, shineStyle]}/>
        <View style={styles.cardTop}><Text maxFontSizeMultiplier={1.2} style={[styles.brand, { fontFamily: 'Manrope700' }]}>SWABHIMAAN</Text><WalletCoin size={38} testID="membership-gift-seal"/></View>
        <View style={styles.cardText}>
          <Text maxFontSizeMultiplier={1.2} style={[styles.title, { fontFamily: font.strong, fontSize: titleSize, lineHeight: Math.round(titleSize * 1.45) }]}>{c.card}</Text>
          {roomy && <Text maxFontSizeMultiplier={1.2} style={[styles.sub, { fontFamily: font.regular }]}>{c.included}</Text>}
          {!!expires && <Text testID="membership-gift-expiry" maxFontSizeMultiplier={1.2} style={[styles.sub, styles.gold, { fontFamily: font.strong }]}>{expires}</Text>}
        </View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.layer, envelopeBox, envelopeStyle, frontLayer]}>
        <Image source={envelopeArt.front} fadeDuration={0} accessible={false} style={fill}/>
        <Animated.View style={[styles.flap, { width: envelope, height: flapHeight, top: 0, transformOrigin: 'top' }, closedFlap]}>
          <Image source={envelopeArt.flap} fadeDuration={0} accessible={false} style={styles.fill}/>
          <Image source={envelopeArt.seal} fadeDuration={0} accessible={false} style={[styles.seal, { left: envelope / 2 - 27, top: flapHeight - 47 }]}/>
        </Animated.View>
      </Animated.View>
      {!revealed && <Pressable testID="membership-gift-open" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={c.openGift}
        accessibilityState={{ busy: phase === 'opening' }} onPress={open} disabled={phase === 'opening'} style={styles.hit}/>}
    </View>
    <View style={styles.foot}>
      {revealed ? <PrimaryButton testID="membership-gift-save" label={c.save} onPress={onSave} labelFontFamily={font.strong} accessibilityLanguage={locale}/>
        : <Text aria-hidden style={[styles.label, { fontFamily: font.strong }, phase === 'opening' && styles.quiet]}>{c.openGift}</Text>}
    </View>
  </View>;
}
const styles = StyleSheet.create({
  wrap: { gap: space.sm, alignItems: 'center' },
  layer: { position: 'absolute' },
  behind: { zIndex: 0 },
  flap: { position: 'absolute', left: 0 },
  fill: { width: '100%', height: '100%' },
  seal: { position: 'absolute', width: 54, height: 54 },
  hit: { ...StyleSheet.absoluteFillObject, zIndex: 5 },
  card: { position: 'absolute', top: 0, left: 0, zIndex: 2, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.membershipRim, overflow: 'hidden', padding: space.base, backgroundColor: colors.membershipBase, justifyContent: 'space-between' },
  shine: { position: 'absolute', left: 0, width: 46, backgroundColor: 'rgba(255,240,196,.2)' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardText: { gap: 2 },
  brand: { color: '#F4D98A', fontSize: 13, letterSpacing: 2 },
  title: { color: colors.onPrimary },
  sub: { color: colors.onPrimary, fontSize: 13, lineHeight: 20 },
  gold: { color: '#F4D98A' },
  foot: { alignSelf: 'stretch', minHeight: size.action, justifyContent: 'center' },
  label: { color: colors.text, fontSize: 16, lineHeight: 24, textAlign: 'center' },
  quiet: { opacity: 0 },
});
