import { type PropsWithChildren, type ReactNode, useEffect, useRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useLocalSearchParams, usePathname } from 'expo-router';
import { languageFonts, type Locale } from '../onboarding/copy';
import { onboardingDialogueSamples } from '../onboarding/dialogueCopy';
import { MascotDialogue } from '../onboarding/MascotDialogue';
import { OnboardingHeader } from '../onboarding/OnboardingHeader';
import { StepProgress } from '../onboarding/StepProgress';
import { space, type } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import { useKeyboardViewport } from './useKeyboardViewport';
import { previewAuth } from './service';
import { entryFrom } from './state';

const growerTheme = {
  bg: '#edfdf3',
  topBar: 'rgba(255,255,255,0.95)',
  card: '#ffffff',
  cardBorder: '#dcece2',
  divider: '#e2f2e8',
  primary: '#005b3f',
  pillBg: '#a8f2d1',
  text: '#111e18',
  muted: '#3e4943',
} as const;

const previewLabels = { en: 'DEVELOPMENT PREVIEW', ta: 'உருவாக்க முன்னோட்டம்', hi: 'विकास पूर्वावलोकन' };

type Props = PropsWithChildren<{
  locale: Locale; title: string; helper: string; backLabel: string; onBack: () => void;
  inputFocused: boolean; footer: ReactNode; verified?: boolean; resendAction?: ReactNode;
}>;
export function AuthLayout({ children, locale, title, helper, backLabel, onBack, inputFocused, footer, verified = false, resendAction }: Props) {
  const { keyboardOpen, webHeight } = useKeyboardViewport(inputFocused);
  const { fontScale, height } = useWindowDimensions();
  const { entry: rawEntry } = useLocalSearchParams<{ entry?: string }>();
  const entry = entryFrom(rawEntry);
  const isOtp = usePathname().endsWith('/otp');
  const completed = (entry === 'trade' ? 2 : 0) + Number(isOtp) + Number(isOtp && verified);
  const resend = resendAction ? <View testID="otp-resend-region">{resendAction}</View> : null;

  const fonts = languageFonts(locale);
  const reduced = useReducedMotion();
  const entrance = useSharedValue(1);
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    if (reduced) { entrance.value = 1; return; }
    entrance.value = 0;
    entrance.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [reduced, entrance]);

  useEffect(() => {
    if (!keyboardOpen) return;
    const timer = setTimeout(() => {
      if (Platform.OS === 'web') {
        const field = document.activeElement;
        if (field instanceof HTMLInputElement) field.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else {
        scroll.current?.scrollToEnd({ animated: false });
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [keyboardOpen]);

  const arrive = useAnimatedStyle(() => ({
    opacity: 0.88 + entrance.value * 0.12,
    transform: [{ translateY: 5 * (1 - entrance.value) }],
  }));

  const compact = keyboardOpen || height < 650;

  return (
    <SafeAreaView style={[styles.safe, webHeight !== undefined && { maxHeight: webHeight }]} edges={['top', 'right', 'bottom', 'left']}>
      {previewAuth && (
        <View style={styles.preview}>
          <Text style={[styles.previewText, { fontFamily: fonts.strong }]}>{previewLabels[locale]}</Text>
        </View>
      )}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View testID="auth-header-region" style={[styles.topBar, keyboardOpen && styles.topBarCompact]}>
          <View style={styles.topInner}>
            <OnboardingHeader locale={locale} backLabel={backLabel} onBack={onBack} />
          </View>
        </View>

        <ScrollView
          ref={scroll}
          style={[styles.flex, styles.scrollViewport]}
          contentContainerStyle={[styles.scrollContent, !keyboardOpen && styles.scrollCentered]}
          keyboardShouldPersistTaps={keyboardOpen ? 'always' : 'handled'}
          keyboardDismissMode={keyboardOpen ? 'none' : Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          <View style={[styles.column, compact && styles.columnCompact]} {...(Platform.OS === 'web' ? { lang: locale } : {})}>
            {entry === 'trade' && (
              <View style={styles.progressWrap}>
                <StepProgress locale={locale} flow="onboarding" completed={completed} />
              </View>
            )}

            <View style={[styles.headingSlot, !keyboardOpen && { minHeight: 36 * fontScale }]}>
              <Text accessibilityRole="header" accessibilityLanguage={locale} style={[styles.heading, { fontFamily: fonts.strong }]}>
                {title}
              </Text>
            </View>

            <View style={styles.guideColumn}>
              <MascotDialogue
                locale={locale}
              text={helper}
              auth
              event={isOtp ? 'otpArrival' : 'phoneGesture'}
              compact={keyboardOpen}
              availableHeight={webHeight}
              samples={onboardingDialogueSamples}
              />
            </View>

            <Animated.View style={[styles.card, keyboardOpen && styles.cardCompact, arrive]}>
              <View style={styles.cardBody}>
                {children}
                {!keyboardOpen && resend}
              </View>
              {!keyboardOpen && footer && (
                <View style={styles.cardFooter}>
                  {footer}
                </View>
              )}
            </Animated.View>
          </View>
        </ScrollView>

        {keyboardOpen && (
          <View testID="keyboard-action-region" style={styles.compactFooter}>
            <View style={styles.compactFooterInner}>
              {resend}
              {footer}
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: growerTheme.bg },
  flex: { flex: 1, minHeight: 0 },
  preview: {
    backgroundColor: growerTheme.pillBg,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: growerTheme.cardBorder,
    paddingVertical: 3,
  },
  previewText: { ...type.caption, fontSize: 10, lineHeight: 14, color: growerTheme.primary, letterSpacing: 1 },
  topBar: {
    width: '100%',
    backgroundColor: growerTheme.topBar,
    borderBottomWidth: 1,
    borderColor: growerTheme.cardBorder,
    paddingVertical: 10,
    paddingHorizontal: space.base,
  },
  topBarCompact: {
    paddingVertical: space.xs,
  },
  topInner: {
    width: '100%',
    maxWidth: 1152,
    alignSelf: 'center',
  },
  scrollViewport: { overflow: 'hidden' },
  scrollContent: { flexGrow: 1 },
  scrollCentered: { justifyContent: 'center' },
  column: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
    paddingHorizontal: space.base,
    paddingVertical: space.xl,
    gap: space.md,
  },
  columnCompact: {
    paddingVertical: space.sm,
    gap: space.md,
  },
  progressWrap: {
    paddingBottom: space.xs,
  },
  headingSlot: { justifyContent: 'center' },
  // Match the 24dp inset / 480dp max onboarding guide without squeezing the form card.
  guideColumn: { width: '100%', maxWidth: 448, alignSelf: 'center', paddingHorizontal: space.sm },
  heading: {
    ...type.headline,
    fontSize: 26,
    lineHeight: 32,
    color: growerTheme.text,
    textAlign: 'center',
  },
  card: {
    backgroundColor: growerTheme.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: growerTheme.cardBorder,
    padding: space.base,
    gap: space.base,
    shadowColor: '#142b22',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  cardCompact: {
    padding: space.base,
    gap: space.md,
  },
  cardBody: {
    gap: space.base,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: growerTheme.divider,
    paddingTop: space.base,
  },
  compactFooter: {
    width: '100%',
    backgroundColor: growerTheme.topBar,
    borderTopWidth: 1,
    borderTopColor: growerTheme.cardBorder,
    paddingTop: space.xs,
    paddingBottom: space.sm,
  },
  compactFooterInner: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
    paddingHorizontal: space.base,
    gap: space.xs,
  },
});
