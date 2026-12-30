import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { CelebrationGlow, CelebrationHeadline, CelebrationStars } from '../rewards/Celebration';
import { closedAt, coinAt, countAt, FIRST_MS, filledAt, JAR, jarCoins, LID_MS, type JarCoin } from '../rewards/jar-fill';
import { celebrationArt, coinArt } from '../rewards/reward-art';
import { RewardScene } from '../rewards/RewardScene';
import { SkipAnimation } from '../rewards/SkipAnimation';
import { space } from '../ui/tokens';
import { useMotionPreference } from '../ui/useReducedMotion';
import { billingLocale } from './copy';
import { reviewBillingCopy } from './review-copy';

type Props = { amount: number; locale: Locale; balance?: string; reference?: string; onContinue: () => void };

function Coin({ coin, time, unit }: { coin: JarCoin; time: SharedValue<number>; unit: number }) {
  const size = JAR.coin * unit;
  const style = useAnimatedStyle(() => {
    const at = coinAt(coin, time.value);
    return { opacity: at.visible ? 1 : 0, transform: [{ translateX: at.x * unit - size / 2 }, { translateY: at.y * unit - size / 2 }, 
      { rotate: `${coin.turn * at.k}deg` }, { scaleX: 0.3 + 0.7 * Math.abs(Math.cos((1 - at.k) * Math.PI * 2 * coin.spins)) }] };
  });
  const glint = useAnimatedStyle(() => {
    const at = coinAt(coin, time.value), wave = Math.sin(at.after * Math.PI);
    return { opacity: wave, transform: [{ translateX: coin.x * unit - size / 2 }, { translateY: coin.y * unit - size * 0.8 }, { scale: 0.3 + wave * 0.9 }, { rotate: `${at.after * 60}deg` }] };
  });
  return <>
    <Animated.Image source={coinArt.coin} fadeDuration={0} style={[styles.piece, { width: size, height: size }, style]}/>
    {coin.glint && <Animated.Image source={celebrationArt.star} tintColor="#FFF3C4" fadeDuration={0} style={[styles.piece, styles.glint, { width: size, height: size }, glint]}/>}
  </>;
}

/** Bought coins drop into the jar one by one, the lid closes, and the jar bursts into glitter. */
export function WalletCelebration(props: Props) {
  const back = useRef(props.onContinue);
  return <RewardScene testID="wallet-celebration" onBack={() => back.current()}><Jar {...props} back={back}/></RewardScene>;
}

function Jar({ amount, locale, balance, reference, onContinue, back }: Props & { back: React.RefObject<() => void> }) {
  const c = reviewBillingCopy[locale], font = languageFonts(locale), number = new Intl.NumberFormat(billingLocale[locale]);
  const preference = useMotionPreference(), still = preference !== false;
  const { width, height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const jar = Math.min(230, width * 0.6, height * 0.29), unit = jar / JAR.width, jarHeight = JAR.height * unit;
  const coins = useMemo(() => jarCoins(amount), [amount]);
  const end = closedAt(amount), full = filledAt(amount);
  const time = useSharedValue(0), enter = useSharedValue(0), shine = useSharedValue(0);
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);
  const left = useRef(false);

  const settle = useCallback(() => {
    cancelAnimation(time); time.value = end + 400; enter.value = 1;
    setCount(amount); setDone(true);
  }, [amount, end, enter, time]);
  useEffect(() => {
    if (preference === null) return;
    if (preference) { settle(); return; }
    enter.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.back(1.5)) });
    time.value = withTiming(end + 400, { duration: end + 400, easing: Easing.linear });
  }, [preference, end, enter, settle, time]);
  useEffect(() => {
    if (done || preference !== false) return;
    const began = Date.now();
    // The clock, not the renderer, ends the scene: a stalled animation cannot trap anyone.
    const timer = setInterval(() => {
      const ms = Date.now() - began;
      if (ms >= end) { setCount(amount); setDone(true); } else setCount(countAt(amount, ms));
    }, 50);
    return () => clearInterval(timer);
  }, [amount, done, end, preference]);
  useEffect(() => {
    if (!done) return;
    AccessibilityInfo.announceForAccessibility([c.coinsAdded, `+${amount} ${c.coins}`, balance && `${c.coinsBalance} ${balance}`].filter(Boolean).join('. '));
    if (!still) shine.value = withDelay(250, withTiming(1, { duration: 950, easing: Easing.inOut(Easing.quad) }));
  }, [amount, balance, c, done, shine, still]);
  const leave = () => { if (left.current) return; left.current = true; onContinue(); };
  useEffect(() => { back.current = done ? leave : settle; });

  const jarStyle = useAnimatedStyle(() => {
    // Each landing gives the glass a small nudge; the lid lands harder.
    const filling = time.value > FIRST_MS + 620 && time.value < full, lid = Math.min(1, Math.max(0, (time.value - full - LID_MS + 60) / 340));
    const thump = filling ? Math.abs(Math.sin(time.value / 46)) * 0.012 : Math.sin(lid * Math.PI) * 0.05;
    return { opacity: Math.min(1, enter.value), transform: [{ translateY: (1 - enter.value) * 60 + thump * jarHeight / 2 }, { scaleX: (0.8 + enter.value * 0.2) * (1 + thump) }, { scaleY: (0.8 + enter.value * 0.2) * (1 - thump) }] };
  });
  const lidStyle = useAnimatedStyle(() => {
    const k = Math.min(1, Math.max(0, (time.value - full) / LID_MS));
    return { opacity: Math.min(1, k * 5), transform: [{ translateY: -(1 - k * k) * 120 * unit }, { rotate: `${(1 - k) * 16}deg` }] };
  });
  const shineStyle = useAnimatedStyle(() => ({ opacity: shine.value > 0 && shine.value < 1 ? 1 : 0, transform: [{ translateX: -jar * 0.5 + shine.value * jar * 1.7 }, { rotate: '18deg' }] }));

  const subject = { width: jar * 1.1, height: jarHeight }, mood = done ? 'won' : 'waiting';
  const fill = { width: jar, height: jarHeight };
  return <>
    <CelebrationGlow mood={mood} subject={subject} still={still}/>
    <Animated.View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.jar, fill, jarStyle]}>
      <Animated.Image source={coinArt.jarBack} fadeDuration={0} style={[styles.piece, fill]}/>
      {coins.map((coin, index) => <Coin key={index} coin={coin} time={time} unit={unit}/>)}
      <Animated.Image source={coinArt.jarFront} fadeDuration={0} style={[styles.piece, fill]}/>
      <View style={[styles.gloss, { left: 36 * unit, top: 150 * unit, width: 408 * unit, height: 388 * unit, borderRadius: 78 * unit }]}>
        <Animated.View style={[styles.shine, { width: jar * 0.18, height: jarHeight * 1.2, top: -jarHeight * 0.2 }, shineStyle]}/>
      </View>
      <Animated.Image source={coinArt.lid} fadeDuration={0} style={[styles.piece, { width: 320 * unit, height: 170 * unit, left: 80 * unit, top: -46 * unit }, lidStyle]}/>
    </Animated.View>
    <CelebrationStars mood={mood} subject={subject} still={still}/>
    <CelebrationHeadline key={done ? 'done' : 'coming'} locale={locale} text={done ? c.coinsAdded : c.coinsComing} above={jarHeight / 2 + (done ? 46 * unit + space.lg : 204 * unit)} still={still}/>
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.words, { marginTop: jarHeight / 2 + space.md }]}>
      <Text testID="wallet-celebration-count" maxFontSizeMultiplier={1.3} style={[styles.count, { fontFamily: 'Manrope700' }]}>+{number.format(count)}</Text>
      <Text maxFontSizeMultiplier={1.3} style={[styles.label, { fontFamily: font.strong }]}>{c.coins}</Text>
      {done && <>
        {!!balance && <Text testID="wallet-celebration-balance" maxFontSizeMultiplier={1.3} style={[styles.detail, { fontFamily: font.regular }]}>{`${c.coinsBalance}: ${balance}`}</Text>}
        {!!reference && <Text testID="wallet-celebration-reference" maxFontSizeMultiplier={1.3} style={[styles.detail, { fontFamily: font.regular }]}>{reference}</Text>}
        <Text testID="wallet-celebration-hint" maxFontSizeMultiplier={1.3} style={[styles.hint, { fontFamily: font.strong }]}>{c.continueGift}</Text>
      </>}
    </View>
    {done ? <Pressable testID="wallet-celebration-continue" accessibilityRole="button" accessibilityLanguage={locale} onPress={leave} style={styles.hit}
      accessibilityLabel={[c.coinsAdded, `+${number.format(amount)} ${c.coins}`, balance && `${c.coinsBalance}: ${balance}`, reference, c.continueGift].filter(Boolean).join('. ')}/>
      : <SkipAnimation testID="wallet-celebration-skip" locale={locale} top={insets.top + space.sm} onPress={settle}/>}
  </>;
}
const styles = StyleSheet.create({
  jar: { zIndex: 1 },
  piece: { position: 'absolute', left: 0, top: 0 },
  glint: { zIndex: 1 },
  gloss: { position: 'absolute', overflow: 'hidden' },
  shine: { position: 'absolute', left: 0, backgroundColor: 'rgba(255,250,226,.34)' },
  words: { position: 'absolute', top: '50%', left: space.xl, right: space.xl, alignItems: 'center', zIndex: 4 },
  count: { color: '#FFDA66', fontSize: 36, lineHeight: 44 },
  label: { color: '#FFFFFF', fontSize: 16, lineHeight: 26 },
  detail: { color: '#E6EFD9', fontSize: 14, lineHeight: 22, textAlign: 'center' },
  hint: { color: '#FFFFFF', fontSize: 16, lineHeight: 26, marginTop: space.md, textAlign: 'center' },
  hit: { ...StyleSheet.absoluteFillObject, zIndex: 5 },
});
