import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { billingLocale } from '../billing/copy';
import { languageFonts, type Locale } from '../onboarding/copy';
import { space } from '../ui/tokens';
import { useMotionPreference } from '../ui/useReducedMotion';
import { CelebrationGlow, CelebrationHeadline, CelebrationStars } from './Celebration';
import { CARD, contactFile, momentsOf } from './coin-lottie';
import { LottieScene } from './LottieScene';
import { RewardScene } from './RewardScene';
import { SkipAnimation } from './SkipAnimation';
import { tearCopy } from './tear-copy';

const STAY = 2600;
type Props = { locale: Locale; subject: string; coinsLeft: number; onClose: () => void };

/** 25 coins open one contact. The coins are already spent when this plays; it only shows it. */
export function CoinUnlock(props: Props) {
  const back = useRef(props.onClose);
  return <RewardScene testID="coin-unlock" onBack={() => back.current()}><Lock {...props} back={back}/></RewardScene>;
}

function Lock({ locale, subject, coinsLeft, onClose, back }: Props & { back: React.RefObject<() => void> }) {
  const copy = tearCopy[locale], font = languageFonts(locale);
  const preference = useMotionPreference(), still = preference !== false;
  const { width, height } = useWindowDimensions(), insets = useSafeAreaInsets();
  const unit = Math.min(300, width * 0.8, height * 0.42) / CARD.card, tall = CARD.cardHeight * unit;
  const source = useMemo(contactFile, []), opensAt = useMemo(() => momentsOf(source).open, [source]);
  const [open, setOpen] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const left = useRef(false), close = useRef(onClose);
  close.current = onClose;
  const settle = useCallback(() => { setSkipped(true); setOpen(true); }, []);
  const leave = useCallback(() => { if (left.current) return; left.current = true; close.current(); }, []);
  useEffect(() => {
    if (preference === null) return;
    if (preference) { settle(); return; }
    const timer = setTimeout(() => setOpen(true), opensAt);
    return () => clearTimeout(timer);
  }, [opensAt, preference, settle]);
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

  const area = { width: CARD.card * unit, height: tall }, mood = open ? 'won' : 'waiting', number = new Intl.NumberFormat(billingLocale[locale]);
  return <>
    <CelebrationGlow mood={mood} subject={area} still={still}/>
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.stage, { width: CARD.width * unit, height: CARD.height * unit, marginLeft: -CARD.width * unit / 2, marginTop: -CARD.height * unit / 2 }]}>
      {preference !== null && <LottieScene source={source} atEnd={still || skipped}/>}
    </View>
    <CelebrationStars mood={mood} subject={area} still={still}/>
    <CelebrationHeadline key={open ? 'open' : 'opening'} locale={locale} text={open ? copy.torn : copy.opening} above={tall / 2 + space.xxl} still={still}/>
    {open && <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.words, { marginTop: tall / 2 + space.xl }]}>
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
  stage: { position: 'absolute', left: '50%', top: '50%', zIndex: 1 },
  words: { position: 'absolute', top: '50%', left: space.xl, right: space.xl, alignItems: 'center', zIndex: 4 },
  used: { color: '#FFDA66', fontSize: 18, lineHeight: 30, textAlign: 'center' },
  detail: { color: '#FFFFFF', fontSize: 15, lineHeight: 24, textAlign: 'center' },
  subject: { color: '#E6EFD9', marginTop: space.sm },
  hit: { ...StyleSheet.absoluteFillObject, zIndex: 5 },
});
