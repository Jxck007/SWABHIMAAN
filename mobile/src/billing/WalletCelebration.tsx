import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { CelebrationGlow, CelebrationHeadline, CelebrationStars } from '../rewards/Celebration';
import { countAt, JAR, jarFile, momentsOf } from '../rewards/coin-lottie';
import { LottieScene } from '../rewards/LottieScene';
import { RewardScene } from '../rewards/RewardScene';
import { SkipAnimation } from '../rewards/SkipAnimation';
import { space } from '../ui/tokens';
import { useMotionPreference } from '../ui/useReducedMotion';
import { billingLocale } from './copy';
import { reviewBillingCopy } from './review-copy';

type Props = { amount: number; locale: Locale; balance?: string; reference?: string; onContinue: () => void };

/** Bought coins drop into the jar one by one, the lid closes, and the jar bursts into glitter. The jar is a Lottie file. */
export function WalletCelebration(props: Props) {
  const back = useRef(props.onContinue);
  return <RewardScene testID="wallet-celebration" onBack={() => back.current()}><Jar {...props} back={back}/></RewardScene>;
}

function Jar({ amount, locale, balance, reference, onContinue, back }: Props & { back: React.RefObject<() => void> }) {
  const c = reviewBillingCopy[locale], font = languageFonts(locale), number = new Intl.NumberFormat(billingLocale[locale]);
  const preference = useMotionPreference(), still = preference !== false;
  const { width, height } = useWindowDimensions(), insets = useSafeAreaInsets();
  // Falling coins need the space above the jar, and a two-line headline must still clear Skip on a short screen.
  const middle = (JAR.top + JAR.floor) / 2, clear = height / 2 - insets.top - 132;
  const unit = Math.min(250 / JAR.glass, (width * 0.64) / JAR.glass, (height * 0.31) / JAR.glass, clear / middle), tall = (JAR.floor - JAR.top) * unit;
  const source = useMemo(() => jarFile(amount), [amount]);
  const moments = useMemo(() => momentsOf(source), [source]);
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const left = useRef(false);

  const settle = useCallback(() => { setSkipped(true); setCount(amount); setDone(true); }, [amount]);
  useEffect(() => {
    if (preference === null) return;
    if (preference) { settle(); return; }
    if (done) return;
    const began = Date.now();
    // The clock, not the player, ends the scene: a stalled animation cannot trap anyone.
    const timer = setInterval(() => {
      const ms = Date.now() - began;
      if (ms >= moments.closed) { setCount(amount); setDone(true); } else setCount(countAt(amount, ms, moments));
    }, 50);
    return () => clearInterval(timer);
  }, [amount, done, moments, preference, settle]);
  useEffect(() => {
    if (done) AccessibilityInfo.announceForAccessibility([c.coinsAdded, `+${amount} ${c.coins}`, balance && `${c.coinsBalance} ${balance}`].filter(Boolean).join('. '));
  }, [amount, balance, c, done]);
  const leave = () => { if (left.current) return; left.current = true; onContinue(); };
  useEffect(() => { back.current = done ? leave : settle; });

  const subject = { width: JAR.glass * unit * 1.1, height: tall }, mood = done ? 'won' : 'waiting';
  return <>
    <CelebrationGlow mood={mood} subject={subject} still={still}/>
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.jar, { width: JAR.width * unit, height: JAR.height * unit,
      marginLeft: -JAR.width * unit / 2, marginTop: -middle * unit }]}>
      {preference !== null && <LottieScene source={source} atEnd={still || skipped}/>}
    </View>
    <CelebrationStars mood={mood} subject={subject} still={still}/>
    <CelebrationHeadline key={done ? 'done' : 'coming'} locale={locale} text={done ? c.coinsAdded : c.coinsComing} above={done ? tall / 2 + space.lg : middle * unit + space.xs} still={still}/>
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.words, { marginTop: tall / 2 + space.md }]}>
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
  jar: { position: 'absolute', left: '50%', top: '50%', zIndex: 1 },
  words: { position: 'absolute', top: '50%', left: space.xl, right: space.xl, alignItems: 'center', zIndex: 4 },
  count: { color: '#FFDA66', fontSize: 36, lineHeight: 44 },
  label: { color: '#FFFFFF', fontSize: 16, lineHeight: 26 },
  detail: { color: '#E6EFD9', fontSize: 14, lineHeight: 22, textAlign: 'center' },
  hint: { color: '#FFFFFF', fontSize: 16, lineHeight: 26, marginTop: space.md, textAlign: 'center' },
  hit: { ...StyleSheet.absoluteFillObject, zIndex: 5 },
});
