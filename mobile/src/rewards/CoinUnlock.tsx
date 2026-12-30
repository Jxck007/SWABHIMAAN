import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { billingLocale } from '../billing/copy';
import { languageFonts, type Locale } from '../onboarding/copy';
import { space } from '../ui/tokens';
import { useMotionPreference } from '../ui/useReducedMotion';
import { CelebrationGlow, CelebrationHeadline, CelebrationStars } from './Celebration';
import { coinArt } from './reward-art';
import { RewardScene } from './RewardScene';
import { SkipAnimation } from './SkipAnimation';
import { tearCopy } from './tear-copy';

const COINS = 10, FIRST = 300, STEP = 85, FLIGHT = 560;
const FULL = FIRST + (COINS - 1) * STEP + FLIGHT, OPEN = FULL + 260, STAY = 2300;
type Props = { locale: Locale; subject: string; coinsLeft: number; onClose: () => void };

/** One coin leaves the wallet at the bottom of the screen and drops into the keyhole. */
function Flying({ index, time, rise, size }: { index: number; time: SharedValue<number>; rise: number; size: number }) {
  const side = index % 2 ? 1 : -1, bow = side * (50 + ((index * 29) % 60));
  const style = useAnimatedStyle(() => {
    const k = Math.min(1, Math.max(0, (time.value - FIRST - index * STEP) / FLIGHT)), ease = k * k * (3 - 2 * k);
    return { opacity: k <= 0 || k >= 1 ? 0 : Math.min(1, k * 6), transform: [{ translateX: Math.sin(k * Math.PI) * bow }, { translateY: (1 - ease) * rise }, 
      { scaleX: 0.35 + 0.65 * Math.abs(Math.cos(k * Math.PI * 3)) }, { scale: 1 - Math.max(0, k - 0.65) * 2 }] };
  });
  return <Animated.Image source={coinArt.coin} fadeDuration={0} style={[styles.coin, { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }, style]}/>;
}

/** 25 coins open one contact. The coins are already spent when this plays; it only shows it. */
export function CoinUnlock(props: Props) {
  const back = useRef(props.onClose);
  return <RewardScene testID="coin-unlock" onBack={() => back.current()}><Lock {...props} back={back}/></RewardScene>;
}

function Lock({ locale, subject, coinsLeft, onClose, back }: Props & { back: React.RefObject<() => void> }) {
  const copy = tearCopy[locale], font = languageFonts(locale);
  const preference = useMotionPreference(), still = preference !== false;
  const { width, height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const lock = Math.min(150, width * 0.4, height * 0.2), bodyHeight = lock * 250 / 300, shackleHeight = lock * 220 / 300, total = bodyHeight + shackleHeight * 0.78;
  const time = useSharedValue(0), enter = useSharedValue(0);
  const [open, setOpen] = useState(false);
  const left = useRef(false), close = useRef(onClose);
  close.current = onClose;
  const settle = useCallback(() => { cancelAnimation(time); time.value = OPEN + 400; enter.value = 1; setOpen(true); }, [enter, time]);
  const leave = useCallback(() => { if (left.current) return; left.current = true; close.current(); }, []);
  useEffect(() => {
    if (preference === null) return;
    if (preference) { settle(); return; }
    enter.value = withTiming(1, { duration: 360, easing: Easing.out(Easing.back(1.5)) });
    time.value = withTiming(OPEN + 400, { duration: OPEN + 400, easing: Easing.linear });
    const timer = setTimeout(() => setOpen(true), FULL + 120);
    return () => clearTimeout(timer);
  }, [preference, enter, settle, time]);
  useEffect(() => {
    if (!open) return;
    AccessibilityInfo.announceForAccessibility(`${copy.torn}. ${copy.coinsUsed}. ${coinsLeft} ${copy.coinsLeft}`);
    let timer: ReturnType<typeof setTimeout> | undefined, alive = true;
    // The contact is waiting underneath, so close by itself unless a screen reader is being used.
    // Browsers cannot tell, and report true, so only the phone's answer counts.
    void (Platform.OS === 'web' ? Promise.resolve(false) : AccessibilityInfo.isScreenReaderEnabled().catch(() => false)).then(reader => { if (alive && !reader) timer = setTimeout(leave, STAY); });
    return () => { alive = false; clearTimeout(timer); };
  }, [open, coinsLeft, copy, leave]);
  useEffect(() => { back.current = open ? leave : settle; });

  const lockStyle = useAnimatedStyle(() => {
    const taking = time.value > FIRST + FLIGHT && time.value < FULL + 60, pop = Math.sin(Math.min(1, Math.max(0, (time.value - FULL) / 420)) * Math.PI);
    return { opacity: Math.min(1, enter.value), transform: [{ scale: (0.7 + enter.value * 0.3) * (1 + pop * 0.14 + (taking ? Math.abs(Math.sin(time.value / 54)) * 0.035 : 0)) }, { rotate: `${pop * -5}deg` }] };
  });
  const shackle = useAnimatedStyle(() => {
    const k = Math.min(1, Math.max(0, (time.value - FULL) / 260)), spring = 1 - (1 - k) * (1 - k);
    return { transform: [{ translateY: -spring * shackleHeight * 0.24 }, { rotate: `${spring * 13}deg` }] };
  });
  const area = { width: lock * 1.3, height: total }, mood = open ? 'won' : 'waiting', number = new Intl.NumberFormat(billingLocale[locale]);
  return <>
    <CelebrationGlow mood={mood} subject={area} still={still}/>
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.stage, { width: lock, height: total }]}>
      <Animated.View style={[StyleSheet.absoluteFill, lockStyle]}>
        <Animated.Image source={coinArt.lockShackle} fadeDuration={0} style={[styles.part, { top: 0, width: lock, height: shackleHeight, transformOrigin: '78% 100%' }, shackle]}/>
        <Animated.Image source={coinArt.lockBody} fadeDuration={0} style={[styles.part, { bottom: 0, width: lock, height: bodyHeight }]}/>
      </Animated.View>
      <View style={[styles.keyhole, { top: total - bodyHeight * 0.55 }]}>
        {!still && Array.from({ length: COINS }, (_, index) => <Flying key={index} index={index} time={time} rise={height / 2} size={54}/>)}
      </View>
    </View>
    <CelebrationStars mood={mood} subject={area} still={still}/>
    <CelebrationHeadline key={open ? 'open' : 'opening'} locale={locale} text={open ? copy.torn : copy.opening} above={total / 2 + space.xxl} still={still}/>
    {open && <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.words, { marginTop: total / 2 + space.xl }]}>
      <Text maxFontSizeMultiplier={1.3} style={[styles.used, { fontFamily: font.strong }]}>{copy.coinsUsed}</Text>
      <Text testID="coin-unlock-left" maxFontSizeMultiplier={1.3} style={[styles.detail, { fontFamily: font.regular }]}>{`${number.format(coinsLeft)} ${copy.coinsLeft}`}</Text>
      <Text maxFontSizeMultiplier={1.3} style={[styles.detail, styles.subject, { fontFamily: font.regular }]}>{subject}</Text>
    </View>}
    {open ? <Pressable testID="coin-unlock-close" accessibilityRole="button" accessibilityLanguage={locale} onPress={leave} style={styles.hit}
      accessibilityLabel={`${copy.torn}. ${copy.coinsUsed}. ${number.format(coinsLeft)} ${copy.coinsLeft}. ${copy.close}`}/>
      : <SkipAnimation testID="coin-unlock-skip" locale={locale} top={insets.top + space.sm} onPress={settle}/>}
  </>;
}
const styles = StyleSheet.create({
  stage: { zIndex: 1 },
  part: { position: 'absolute', left: 0 },
  keyhole: { position: 'absolute', left: '50%' },
  coin: { position: 'absolute' },
  words: { position: 'absolute', top: '50%', left: space.xl, right: space.xl, alignItems: 'center', zIndex: 4 },
  used: { color: '#FFDA66', fontSize: 18, lineHeight: 30, textAlign: 'center' },
  detail: { color: '#FFFFFF', fontSize: 15, lineHeight: 24, textAlign: 'center' },
  subject: { color: '#E6EFD9', marginTop: space.sm },
  hit: { ...StyleSheet.absoluteFillObject, zIndex: 5 },
});
