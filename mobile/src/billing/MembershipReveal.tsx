import { BlurView } from 'expo-blur';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { envelopeArt } from '../rewards/reward-art';
import { CelebrationGlow, CelebrationHeadline, CelebrationStars } from '../rewards/Celebration';
import { rewardCopy } from '../rewards/reward-copy';
import { SkipAnimation } from '../rewards/SkipAnimation';
import { useMotionPreference } from '../ui/useReducedMotion';
import { colors, radius, space } from '../ui/tokens';
import { reviewBillingCopy } from './review-copy';
import { WalletCoin } from './WalletCoin';

const CARD_RATIO = 1.75, ENVELOPE_RATIO = 640 / 410, FLAP_RATIO = 640 / 262;
const OPEN_MS = 2100, BURST_AT = 1200;
type Props = { locale: Locale; expires?: string; onContinue: () => void };
/** Progress of one beat of the opening, in milliseconds, eased at both ends. */
function beat(ms: number, from: number, to: number) {
  'worklet';
  const k = Math.min(1, Math.max(0, (ms - from) / (to - from)));
  return k * k * (3 - 2 * k);
}

/**
 * The paid membership arrives in an envelope on the same blurred screen as the
 * gift box: the flap lifts, the foil card slides out, the envelope disappears
 * and the card is left alone in the centre.
 * Layered native views; the choreography follows React Bits' Advent day 18.
 */
export function MembershipReveal(props: Props) {
  const back = useRef(props.onContinue);
  return <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={() => back.current()}>
    <Reveal {...props} back={back}/>
  </Modal>;
}

function Reveal({ locale, expires, onContinue, back }: Props & { back: React.RefObject<() => void> }) {
  const c = reviewBillingCopy[locale], font = languageFonts(locale);
  const preference = useMotionPreference(), reduced = preference !== false;
  const { width, height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'revealed'>('sealed');
  const time = useSharedValue(0), float = useSharedValue(0), shine = useSharedValue(0), enter = useSharedValue(0);
  const fallback = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const nudge = useSharedValue(0);
  const [won, setWon] = useState(false);
  const burstTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const left = useRef(false);

  // The stage is exactly the card at rest, so the card ends in the true centre.
  const cardWidth = Math.min(330, width - 48, Math.max(220, height * 0.34 * CARD_RATIO));
  const cardHeight = cardWidth / CARD_RATIO;
  // Tamil and Hindi names are longer: keep them on one line, whole.
  const roomy = cardWidth >= 300, titleSize = locale === 'en' ? 21 : roomy ? 18 : 16;
  const envelope = cardWidth * 0.86, envelopeHeight = envelope / ENVELOPE_RATIO, flapHeight = envelope / FLAP_RATIO;
  const envelopeTop = (cardHeight - envelopeHeight) / 2;
  const inside = (envelope * 0.9) / cardWidth;
  const tucked = envelopeTop + envelopeHeight * 0.07 - (cardHeight * (1 - inside)) / 2;
  const sunk = envelopeHeight * 0.5;

  const reveal = useCallback(() => {
    clearTimeout(fallback.current); clearTimeout(burstTimer.current);
    setWon(true);
    setPhase(current => {
      if (current !== 'revealed') AccessibilityInfo.announceForAccessibility([c.member, c.card, expires].filter(Boolean).join('. '));
      return 'revealed';
    });
  }, [c, expires]);
  /** Straight to the finished card: Skip, reduced motion or a stalled animation. */
  const settle = useCallback(() => { enter.value = 1; float.value = 0; nudge.value = 0; shine.value = 0; time.value = OPEN_MS; reveal(); }, [enter, float, nudge, reveal, shine, time]);
  useEffect(() => {
    if (preference === true) settle();
    else if (preference === false) {
      enter.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) });
      float.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }), -1, true);
      // A small shake now and then: something inside wants to come out.
      nudge.value = withRepeat(withSequence(withDelay(1300, withTiming(1, { duration: 90 })), withTiming(-1, { duration: 110 }), withTiming(0.7, { duration: 100 }), withTiming(-0.4, { duration: 90 }), withTiming(0, { duration: 110 })), -1, false);
    }
  }, [preference, enter, float, nudge, settle]);
  useEffect(() => () => { clearTimeout(fallback.current); clearTimeout(burstTimer.current); }, []);
  const open = () => {
    if (phase !== 'sealed' || preference === null) return;
    if (reduced) { settle(); return; }
    setPhase('opening');
    float.value = withTiming(0, { duration: 160 });
    nudge.value = withTiming(0, { duration: 100 });
    burstTimer.current = setTimeout(() => setWon(true), BURST_AT);
    time.value = withTiming(OPEN_MS, { duration: OPEN_MS, easing: Easing.linear }, finished => { if (finished) runOnJS(reveal)(); });
    shine.value = withDelay(1800, withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 1 })));
    // The card is already paid for: a stalled animation must never hide it.
    fallback.current = setTimeout(settle, OPEN_MS + 700);
  };
  const leave = () => { if (left.current) return; left.current = true; onContinue(); };
  const revealed = phase === 'revealed';
  useEffect(() => { back.current = revealed ? leave : settle; });

  const envelopeStyle = useAnimatedStyle(() => {
    const drop = beat(time.value, 620, 1500);
    return { opacity: enter.value * (1 - beat(time.value, 1260, 1720)),
      transform: [{ translateY: drop * sunk - float.value * 6 }, { scale: (0.9 + enter.value * 0.1) * (1 - drop * 0.06) }, { rotate: `${nudge.value * 2.4}deg` }] };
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
    const rise = beat(time.value, 520, 1240), rest = beat(time.value, 1210, 1950), drop = beat(time.value, 620, 1500);
    // Clear the pocket completely before the card is allowed in front of it.
    const clear = tucked - cardHeight * inside * 0.98;
    return { opacity: time.value > 60 ? 1 : 0, transform: [
      { translateY: interpolate(rest, [0, 1], [interpolate(rise, [0, 1], [tucked, clear + drop * sunk * 0.4]), 0]) },
      { scale: interpolate(rest, [0, 1], [inside, 1]) }, { rotate: `${Math.sin(rest * Math.PI) * -2.5}deg` },
    ] };
  });
  const shineStyle = useAnimatedStyle(() => ({ opacity: shine.value > 0 && shine.value < 1 ? 1 : 0,
    transform: [{ translateX: interpolate(shine.value, [0, 1], [-cardWidth * 0.5, cardWidth * 1.2]) }, { rotate: '18deg' }] }));
  const openHint = useAnimatedStyle(() => ({ opacity: enter.value * (1 - beat(time.value, 0, 160)) }));
  const continueHint = useAnimatedStyle(() => ({ opacity: beat(time.value, 1850, OPEN_MS) }));

  const envelopeBox = { width: envelope, height: envelopeHeight, top: envelopeTop, left: (cardWidth - envelope) / 2 };
  const fill = { width: envelope, height: envelopeHeight };
  const hint = [styles.hint, { width: width - space.xl * 2, left: (cardWidth - width) / 2 + space.xl }];
  const mood = won ? 'won' : phase === 'opening' ? 'opening' : 'waiting', card = { width: cardWidth, height: cardHeight };
  return <View testID="membership-gift" accessibilityViewIsModal style={styles.root}>
    <BlurView testID="membership-gift-blur" intensity={38} tint="dark" experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined} style={StyleSheet.absoluteFill}/>
    <View style={styles.veil}/>
    <CelebrationGlow mood={mood} subject={card} still={reduced}/>
    <View pointerEvents="none" style={{ width: cardWidth, height: cardHeight, zIndex: 1 }}>
      <Animated.View needsOffscreenAlphaCompositing style={[styles.layer, envelopeBox, envelopeStyle, styles.behind]}>
        <Animated.View style={[styles.flap, { width: envelope, height: flapHeight, bottom: envelopeHeight - 1, transformOrigin: 'bottom' }, openFlap]}>
          <Image source={envelopeArt.flapOpen} fadeDuration={0} accessible={false} style={styles.fill}/>
        </Animated.View>
        <Image source={envelopeArt.back} fadeDuration={0} accessible={false} style={fill}/>
      </Animated.View>
      <Animated.View testID="membership-gift-card" aria-hidden importantForAccessibility="no-hide-descendants"
        style={[styles.card, { width: cardWidth, height: cardHeight }, cardStyle]}>
        <Image source={require('../../assets/profile/subscription-foil.jpg')} style={[StyleSheet.absoluteFill, styles.fill]} resizeMode="cover" accessible={false}/>
        <Animated.View style={[styles.shine, { height: cardHeight * 1.6, top: -cardHeight * 0.3 }, shineStyle]}/>
        <View style={styles.cardTop}><Text maxFontSizeMultiplier={1.2} style={[styles.brand, { fontFamily: 'Manrope700' }]}>SWABHIMAAN</Text><WalletCoin size={38} testID="membership-gift-emblem"/></View>
        <View style={styles.cardText}>
          <Text maxFontSizeMultiplier={1.2} style={[styles.title, { fontFamily: font.strong, fontSize: titleSize, lineHeight: Math.round(titleSize * 1.45) }]}>{c.card}</Text>
          {roomy && <Text maxFontSizeMultiplier={1.2} style={[styles.sub, { fontFamily: font.regular }]}>{c.included}</Text>}
          {!!expires && <Text testID="membership-gift-expiry" maxFontSizeMultiplier={1.2} style={[styles.sub, styles.gold, { fontFamily: font.strong }]}>{expires}</Text>}
        </View>
      </Animated.View>
      <Animated.View needsOffscreenAlphaCompositing style={[styles.layer, envelopeBox, envelopeStyle, frontLayer]}>
        <Image source={envelopeArt.front} fadeDuration={0} accessible={false} style={fill}/>
        <Animated.View style={[styles.flap, { width: envelope, height: flapHeight, top: 0, transformOrigin: 'top' }, closedFlap]}>
          <Image source={envelopeArt.flap} fadeDuration={0} accessible={false} style={styles.fill}/>
        </Animated.View>
      </Animated.View>
      <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" style={[hint, { top: envelopeTop + envelopeHeight + space.xl }, openHint]}>
        <Text style={[styles.hintText, { fontFamily: font.strong }]}>{c.openGift}</Text>
      </Animated.View>
      <Animated.View testID="membership-gift-continue-text" aria-hidden importantForAccessibility="no-hide-descendants" style={[hint, { top: cardHeight + space.xl }, continueHint]}>
        <Text style={[styles.hintText, { fontFamily: font.strong }]}>{c.continueGift}</Text>
      </Animated.View>
    </View>
    <CelebrationStars mood={mood} subject={card} still={reduced}/>
    {phase !== 'opening' && <CelebrationHeadline key={phase} locale={locale} text={revealed ? c.member : rewardCopy[locale].special} above={cardHeight / 2 + space.xl} still={reduced}/>}
    {/* The whole screen is the target: first to open, then to continue. */}
    <Pressable key={revealed ? 'continue' : 'open'} testID={revealed ? 'membership-gift-continue' : 'membership-gift-open'} accessibilityRole="button" accessibilityLanguage={locale}
      accessibilityLabel={revealed ? [c.member, c.card, c.included, expires, c.continueGift].filter(Boolean).join('. ') : c.openGift}
      accessibilityState={{ busy: phase === 'opening' }} disabled={phase === 'opening'} onPress={revealed ? leave : open} style={styles.hit}/>
    {!revealed && <SkipAnimation testID="membership-gift-skip" locale={locale} top={insets.top + space.sm} onPress={settle}/>}
  </View>;
}
const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  veil: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(14,32,23,.7)' },
  layer: { position: 'absolute' },
  behind: { zIndex: 0 },
  flap: { position: 'absolute', left: 0 },
  fill: { width: '100%', height: '100%' },
  hit: { ...StyleSheet.absoluteFillObject, zIndex: 5 },
  card: { position: 'absolute', top: 0, left: 0, zIndex: 2, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.membershipRim, overflow: 'hidden', padding: space.base, backgroundColor: colors.membershipBase, justifyContent: 'space-between' },
  shine: { position: 'absolute', left: 0, width: 46, backgroundColor: 'rgba(255,240,196,.2)' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardText: { gap: 2 },
  brand: { color: '#F4D98A', fontSize: 13, letterSpacing: 2 },
  title: { color: colors.onPrimary },
  sub: { color: colors.onPrimary, fontSize: 13, lineHeight: 20 },
  gold: { color: '#F4D98A' },
  hint: { position: 'absolute' },
  hintText: { color: '#FFFFFF', fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
