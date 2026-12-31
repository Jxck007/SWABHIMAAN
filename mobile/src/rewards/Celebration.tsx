import { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { languageFonts, type Locale } from '../onboarding/copy';
import { celebrationArt } from './reward-art';

/** `waiting` builds anticipation, `opening` brightens it, `won` bursts once and then only twinkles. */
export type CelebrationMood = 'waiting' | 'opening' | 'won';
/** Size of the thing being celebrated; it always sits in the centre of the screen. */
type Subject = { width: number; height: number };
type Props = { mood: CelebrationMood; subject: Subject; still: boolean };

const TINTS = ['#FFE9A8', '#F4B84A', '#FFFDF2', '#C6E94D'];
const LOOP_MS = 7200, BURST_MS = 2100;
/** x and y as a share of the subject's half size, extra pixels outwards, size, loops, phase. */
const TWINKLES = [
  [-1, -0.7, 14, 22, 2, 0], [1, -0.85, 12, 16, 3, 0.3], [1, 0.5, 15, 24, 2, 0.55], [-1, 0.65, 12, 14, 3, 0.75],
  [-0.62, -1, 14, 13, 3, 0.15], [0.7, -1, 16, 20, 2, 0.8], [-0.85, 1, 14, 18, 2, 0.4], [0.86, 1, 12, 13, 3, 0.62],
  [-1, 0, 16, 11, 3, 0.5], [1, -0.1, 16, 12, 3, 0.05], [0.05, -1, 12, 10, 2, 0.92], [-0.3, -0.55, 0, 9, 3, 0.35],
] as const;
/** A fixed scatter: the golden angle spreads the stars evenly without randomness. */
const BURST = Array.from({ length: 38 }, (_, i) => ({
  angle: i * 2.39996, reach: 0.62 + ((i * 7) % 10) / 13, size: 10 + ((i * 5) % 4) * 6, spin: (i % 2 ? 1 : -1) * (120 + (i % 5) * 50),
  delay: ((i * 3) % 7) * 0.012, tint: TINTS[i % TINTS.length],
}));

function Twinkle({ index, loop, shown, subject }: { index: number; loop: SharedValue<number>; shown: SharedValue<number>; subject: Subject }) {
  const [x, y, out, size, loops, phase] = TWINKLES[index];
  const style = useAnimatedStyle(() => {
    const wave = Math.max(0, Math.sin((loop.value * loops + phase) * Math.PI * 2));
    return { opacity: wave * shown.value, transform: [{ scale: 0.35 + wave * 0.65 }, { rotate: `${wave * 40}deg` }] };
  });
  return <Animated.Image source={celebrationArt.star} tintColor={TINTS[index % TINTS.length]} fadeDuration={0} accessible={false}
    style={[styles.star, { width: size, height: size, marginLeft: x * (subject.width / 2 + out) - size / 2, marginTop: y * (subject.height / 2 + out) - size / 2 }, style]}/>;
}

function Spark({ index, burst, subject }: { index: number; burst: SharedValue<number>; subject: Subject }) {
  const { angle, reach, size, spin, delay, tint } = BURST[index];
  const reachX = subject.width * 0.72 * reach, reachY = subject.height * 1.15 * reach;
  const style = useAnimatedStyle(() => {
    const k = Math.min(1, Math.max(0, (burst.value - delay) / (1 - delay))), fly = 1 - (1 - k) ** 4;
    // Fly out fast, hang, then drift down like glitter.
    return { opacity: k <= 0 || k >= 1 ? 0 : Math.min(1, k * 14) * (1 - k) ** 0.8 * (0.7 + 0.3 * Math.sin(k * 40 + angle)),
      transform: [{ translateX: Math.cos(angle) * reachX * fly }, { translateY: Math.sin(angle) * reachY * fly + k * k * 90 },
        { rotate: `${spin * fly}deg` }, { scale: 0.4 + Math.min(1, k * 5) * 0.8 - k * 0.5 }] };
  });
  return <Animated.Image source={celebrationArt.star} tintColor={tint} fadeDuration={0} accessible={false}
    style={[styles.star, { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }, style]}/>;
}

/** Warm light behind the subject: it breathes while waiting and opens into rays on arrival. */
export function CelebrationGlow({ mood, subject, still }: Props) {
  const breath = useSharedValue(0), light = useSharedValue(0), rays = useSharedValue(0), turn = useSharedValue(0);
  useEffect(() => {
    if (still) { breath.value = 0.5; turn.value = 0; return; }
    breath.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), -1, true);
    turn.value = withRepeat(withTiming(1, { duration: 42000, easing: Easing.linear }), -1, false);
    return () => { cancelAnimation(breath); cancelAnimation(turn); };
  }, [still, breath, turn]);
  useEffect(() => {
    const strength = mood === 'waiting' ? 0.5 : mood === 'opening' ? 0.85 : 0.75, spread = mood === 'won' ? 1 : 0;
    light.value = still ? strength : withTiming(strength, { duration: 600 });
    rays.value = still ? spread : withTiming(spread, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [mood, still, light, rays]);
  const glowSize = Math.max(subject.width, subject.height) * 1.7, raySize = Math.max(subject.width, subject.height) * 2.1;
  const glow = useAnimatedStyle(() => ({ opacity: light.value * (0.75 + breath.value * 0.25), transform: [{ scale: 0.92 + breath.value * 0.1 + rays.value * 0.12 }] }));
  const beams = useAnimatedStyle(() => ({ opacity: rays.value * 0.8, transform: [{ rotate: `${turn.value * 360}deg` }, { scale: 0.5 + rays.value * 0.5 }] }));
  return <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.centre, styles.behind]}>
    <Animated.Image source={celebrationArt.rays} fadeDuration={0} style={[styles.light, { width: raySize, height: raySize, marginLeft: -raySize / 2, marginTop: -raySize / 2 }, beams]}/>
    <Animated.Image source={celebrationArt.glow} fadeDuration={0} style={[styles.light, { width: glowSize, height: glowSize, marginLeft: -glowSize / 2, marginTop: -glowSize / 2 }, glow]}/>
  </View>;
}

/** Glitter stars in front of the subject. Decorative only: it never takes a touch or holds up a step. */
export function CelebrationStars({ mood, subject, still }: Props) {
  const loop = useSharedValue(0), shown = useSharedValue(0), burst = useSharedValue(0);
  useEffect(() => {
    // Without motion the stars are simply there, caught mid-twinkle.
    if (still) { cancelAnimation(burst); burst.value = 0; loop.value = 0.12; shown.value = 1; return; }
    shown.value = withDelay(200, withTiming(1, { duration: 500 }));
    loop.value = withRepeat(withTiming(1, { duration: LOOP_MS, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(loop);
  }, [still, burst, loop, shown]);
  useEffect(() => {
    if (mood === 'won' && !still) burst.value = withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: BURST_MS, easing: Easing.linear }));
  }, [mood, still, burst]);
  return <View testID="celebration-stars" pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={styles.centre}>
    {TWINKLES.map((_, index) => <Twinkle key={index} index={index} loop={loop} shown={shown} subject={subject}/>)}
    {mood === 'won' && !still && BURST.map((_, index) => <Spark key={index} index={index} burst={burst} subject={subject}/>)}
  </View>;
}

/** One line above the subject. It pops in, and is announced by the screen itself. */
export function CelebrationHeadline({ text, locale, above, still }: { text: string; locale: Locale; above: number; still: boolean }) {
  const enter = useSharedValue(0), { width } = useWindowDimensions();
  useEffect(() => { enter.value = still ? 1 : withTiming(1, { duration: 420, easing: Easing.out(Easing.back(1.8)) }); }, [still, enter]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, enter.value), transform: [{ translateY: (1 - enter.value) * 14 }, { scale: 0.9 + enter.value * 0.1 }] }));
  return <Animated.View testID="celebration-headline" pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.headline, { marginBottom: above }, style]}>
    <Text maxFontSizeMultiplier={1.3} style={[styles.headlineText, (locale !== 'en' || width < 360) && styles.headlineLong, { fontFamily: languageFonts(locale).strong }]}>{text}</Text>
  </Animated.View>;
}
const styles = StyleSheet.create({
  centre: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', zIndex: 4 },
  behind: { zIndex: 0 },
  star: { position: 'absolute', left: '50%', top: '50%' },
  light: { position: 'absolute', left: '50%', top: '50%' },
  headline: { position: 'absolute', left: 24, right: 24, bottom: '50%', alignItems: 'center', zIndex: 4 },
  headlineText: { color: '#FFFDF2', fontSize: 24, lineHeight: 34, textAlign: 'center' },
  headlineLong: { fontSize: 20, lineHeight: 32 },
});
