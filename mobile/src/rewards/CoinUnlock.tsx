import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { billingLocale } from '../billing/copy';
import { reviewBillingCopy } from '../billing/review-copy';
import { languageFonts, type Locale } from '../onboarding/copy';
import { space } from '../ui/tokens';
import { useMotionPreference } from '../ui/useReducedMotion';
import { CelebrationGlow, CelebrationHeadline, CelebrationStars } from './Celebration';
import { CARD, contactFile, momentsOf } from './coin-lottie';
import { LottieScene } from './LottieScene';
import { RewardScene } from './RewardScene';
import { SkipAnimation } from './SkipAnimation';
import { tearCopy } from './tear-copy';

type Contact = { name: string; place: string; phone: string };
type Props = { locale: Locale; subject: string; contact: Contact; coinsLeft: number; onClose: () => void };

/** 25 coins open one contact. The coins are already spent when this plays; it only shows it. */
export function CoinUnlock(props: Props) {
  const back = useRef(props.onClose);
  return <RewardScene testID="coin-unlock" onBack={() => back.current()}><Lock {...props} back={back}/></RewardScene>;
}

function Lock({ locale, subject, contact, coinsLeft, onClose, back }: Props & { back: React.RefObject<() => void> }) {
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
    AccessibilityInfo.announceForAccessibility(`${copy.torn}. ${contact.name}. ${contact.phone}. ${copy.coinsUsed}. ${coinsLeft} ${copy.coinsLeft}`);
  }, [open, coinsLeft, contact, copy]);
  useEffect(() => { back.current = open ? leave : settle; });

  const area = { width: CARD.card * unit, height: tall }, mood = open ? 'won' : 'waiting', number = new Intl.NumberFormat(billingLocale[locale]);
  return <>
    <CelebrationGlow mood={mood} subject={area} still={still}/>
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.stage, { width: CARD.width * unit, height: CARD.height * unit, marginLeft: -CARD.width * unit / 2, marginTop: -CARD.height * unit / 2 }]}>
      {preference !== null && <LottieScene source={source} atEnd={still || skipped}/>}
      {open && <Animated.View testID="coin-unlock-contact" entering={still ? undefined : FadeIn.delay(480).duration(260)} style={StyleSheet.absoluteFill}>
        <View style={{ position: 'absolute', left: CARD.text.left * unit, top: CARD.text.top * unit, width: CARD.text.width * unit }}>
          <Text numberOfLines={2} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={[styles.name, { fontFamily: font.strong }]}>{contact.name}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={[styles.place, { fontFamily: font.regular }]}>{contact.place}</Text>
        </View>
        <View style={{ position: 'absolute', justifyContent: 'center', left: CARD.phone.left * unit, top: CARD.phone.top * unit, width: CARD.phone.width * unit, height: CARD.phone.height * unit }}>
          <Text testID="coin-unlock-phone" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={[styles.phone, { fontFamily: 'Manrope700' }]}>{contact.phone}</Text>
        </View>
      </Animated.View>}
    </View>
    <CelebrationStars mood={mood} subject={area} still={still}/>
    <CelebrationHeadline key={open ? 'open' : 'opening'} locale={locale} text={open ? copy.torn : copy.opening} above={tall / 2 + space.xxl} still={still}/>
    {open && <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.words, { marginTop: tall / 2 + space.xl }]}>
      <Text maxFontSizeMultiplier={1.3} style={[styles.used, { fontFamily: font.strong }]}>{copy.coinsUsed}</Text>
      <Text testID="coin-unlock-left" maxFontSizeMultiplier={1.3} style={[styles.detail, { fontFamily: font.regular }]}>{`${number.format(coinsLeft)} ${copy.coinsLeft}`}</Text>
      <Text maxFontSizeMultiplier={1.3} style={[styles.detail, styles.subject, { fontFamily: font.regular }]}>{subject}</Text>
      <Text testID="coin-unlock-hint" maxFontSizeMultiplier={1.3} style={[styles.hint, { fontFamily: font.strong }]}>{reviewBillingCopy[locale].continueGift}</Text>
    </View>}
    {open ? <Pressable testID="coin-unlock-close" accessibilityRole="button" accessibilityLanguage={locale} onPress={leave} style={styles.hit}
      accessibilityLabel={`${copy.torn}. ${contact.name}. ${contact.phone}. ${copy.coinsUsed}. ${number.format(coinsLeft)} ${copy.coinsLeft}. ${reviewBillingCopy[locale].continueGift}`}/>
      : <SkipAnimation testID="coin-unlock-skip" locale={locale} top={insets.top + space.sm} onPress={settle}/>}
  </>;
}
const styles = StyleSheet.create({
  stage: { position: 'absolute', left: '50%', top: '50%', zIndex: 1 },
  words: { position: 'absolute', top: '50%', left: space.xl, right: space.xl, alignItems: 'center', zIndex: 4 },
  used: { color: '#FFDA66', fontSize: 18, lineHeight: 30, textAlign: 'center' },
  detail: { color: '#FFFFFF', fontSize: 15, lineHeight: 24, textAlign: 'center' },
  subject: { color: '#E6EFD9', marginTop: space.sm },
  hint: { color: '#FFFFFF', fontSize: 16, lineHeight: 26, marginTop: space.md, textAlign: 'center' },
  name: { color: '#143624', fontSize: 16, lineHeight: 22 },
  place: { color: '#4C6352', fontSize: 13, lineHeight: 20 },
  phone: { color: '#143624', fontSize: 15, lineHeight: 22 },
  hit: { ...StyleSheet.absoluteFillObject, zIndex: 5 },
});
