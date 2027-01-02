import { type ThemeColors, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { createContext, Fragment, type PropsWithChildren, useCallback, useContext, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, type SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Locale } from './copy';
import { freshOf } from './fresh-theme';

export type ProgressFlow = 'onboarding' | 'returning' | 'profile';
const ProgressMemory = createContext<React.MutableRefObject<Record<ProgressFlow, number>> | null>(null);

export function StepProgressProvider({ children }: PropsWithChildren) {
  const memory = useRef<Record<ProgressFlow, number>>({ onboarding: 0, returning: 0, profile: 0 });
  return <ProgressMemory.Provider value={memory}>{children}</ProgressMemory.Provider>;
}

const progressCopy = {
  en: { onboarding: 'Onboarding progress', returning: 'Sign-in progress', profile: 'Profile progress', step: (n: number, total: number) => `Step ${n} of ${total}`, done: 'Verified' },
  ta: { onboarding: 'தொடக்க முன்னேற்றம்', returning: 'உள்நுழைவு முன்னேற்றம்', profile: 'சுயவிவர முன்னேற்றம்', step: (n: number, total: number) => `${total} படிகளில் ${n}வது படி`, done: 'சரிபார்க்கப்பட்டது' },
  hi: { onboarding: 'शुरुआत की प्रगति', returning: 'साइन इन की प्रगति', profile: 'प्रोफ़ाइल प्रगति', step: (n: number, total: number) => `${total} में से चरण ${n}`, done: 'सत्यापित' },
};
export function StepProgress({ flow, completed, locale,compact=false,freshTone=false }: { flow: ProgressFlow; completed: number; locale: Locale;compact?:boolean;freshTone?:boolean }) {
  const styles = useThemedStyles(createStyles);
  const memory = useContext(ProgressMemory);
  const total = flow === 'onboarding' ? 4 : flow === 'profile' ? 3 : 2;
  const count = Math.min(total, Math.max(0, completed));
  const cursor = useSharedValue(memory?.current[flow] ?? count);
  useFocusEffect(useCallback(() => {
    cursor.value = memory?.current[flow] ?? count;
    cursor.value = withTiming(count, { duration: 240, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
    if (memory) memory.current[flow] = count;
  }, [flow, memory, cursor, count]));
  const copy = progressCopy[locale];
  const statement = count === total ? copy.done : copy.step(count + 1, total);
  return <View accessibilityRole="progressbar" accessibilityLabel={copy[flow]} accessibilityLanguage={locale}
    accessibilityValue={{ min: 0, max: total, now: count, text: statement }}
    aria-valuemin={0} aria-valuemax={total} aria-valuenow={count} aria-valuetext={statement}
    {...(Platform.OS === 'web' ? { role: 'progressbar' as const } : {})}
    testID={flow === 'profile' ? 'profile-progress' : 'onboarding-progress'}>
    <View style={[styles.row,compact&&styles.compactRow]} aria-hidden importantForAccessibility="no-hide-descendants">
      {Array.from({length: total}, (_, i) => (
        <Fragment key={i}>
          {i > 0 && <Connector index={i - 1} cursor={cursor} freshTone={freshTone} />}
          <View testID="progress-step" style={[styles.step,compact&&styles.compactStep,freshTone&&styles.freshStep,i <= count && styles.reached,freshTone&&i<=count&&styles.freshReached,compact&&i===count&&styles.compactActive]}>
            {i < count ? <View style={styles.check} /> :
              <Text allowFontScaling={false} style={[styles.index,compact&&styles.compactIndex,i === count && (compact?styles.compactActiveIndex:styles.activeIndex)]}>{i + 1}</Text>}
          </View>
        </Fragment>
      ))}
    </View>
  </View>;
}

function Connector({ index, cursor, freshTone }: { index: number; cursor: SharedValue<number>;freshTone:boolean }) {
  const styles = useThemedStyles(createStyles);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, cursor.value - index)) * 100}%` as const }));
  return <View style={[styles.track,freshTone&&styles.freshTrack]}><Animated.View style={[styles.line,freshTone&&styles.freshLine, fill]} /></View>;
}

const createStyles = (colors: ThemeColors) => {
  const fresh = freshOf(colors);
  return StyleSheet.create({
  freshStep:{backgroundColor:fresh.limeSoft},freshReached:{backgroundColor:fresh.forest},freshTrack:{backgroundColor:fresh.edge},freshLine:{backgroundColor:fresh.limePressed},
  compactRow:{gap:4},
  compactStep:{width:18,height:18,borderRadius:9},
  // eslint-disable-next-line no-restricted-syntax -- step numbers inside progress dots
  compactIndex:{fontSize:9,lineHeight:12},
  compactActive:{backgroundColor:colors.primarySoft,borderWidth:1,borderColor:colors.primary},
  compactActiveIndex:{color:colors.primary},
  row: { flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'space-between' },
  step: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.border },
  reached: { backgroundColor: colors.primary },
  // eslint-disable-next-line no-restricted-syntax -- step numbers inside progress dots
  index: { ...type.caption, fontFamily: type.button.fontFamily, fontSize: 12, lineHeight: 16, color: colors.secondary },
  activeIndex: { color: colors.onPrimary },
  check: { borderColor: colors.onPrimary, borderBottomWidth: 1.7, borderRightWidth: 1.7, width: 5, height: 9, transform: [{ translateY: -1 }, { rotate: '45deg' }] },
  track: { flex: 1, height: 2, borderRadius: 1, overflow: 'hidden', backgroundColor: colors.border },
  line: { height: 2, borderRadius: 1, backgroundColor: colors.primary },
});
};
