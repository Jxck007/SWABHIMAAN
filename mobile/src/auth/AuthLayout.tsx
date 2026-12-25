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
import { colors, radius, space, type } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import { useKeyboardViewport } from './useKeyboardViewport';
import { entryFrom } from './state';

const growerTheme = {
  bg: colors.canvas,
  topBar: colors.surface,
  card: colors.surface,
  cardBorder: colors.border,
  divider: colors.border,
  text: colors.text,
} as const;

type Props = PropsWithChildren<{
  locale: Locale; title: string; helper: string; backLabel: string; onBack: () => void;
  inputFocused: boolean; footer: ReactNode; verified?: boolean; resendAction?: ReactNode; feedbackId?: string;
}>;
export function AuthLayout({ children, locale, title, helper, backLabel, onBack, inputFocused, footer, verified = false, resendAction, feedbackId }: Props) {
  const { keyboardOpen, webHeight } = useKeyboardViewport(inputFocused);
  const { fontScale, height } = useWindowDimensions();
  const { entry: rawEntry } = useLocalSearchParams<{ entry?: string }>();
  const entry = entryFrom(rawEntry);
  const isOtp = usePathname().endsWith('/otp');
  const completed = (entry === 'trade' ? 2 : 0) + Number(isOtp) + Number(isOtp && verified);
  const resend = resendAction ? <View testID="otp-resend-region">{resendAction}</View> : null;
  const compact = keyboardOpen || height < 650;

  const fonts = languageFonts(locale, Platform.OS === 'web');
  const reduced = useReducedMotion();
  const entrance = useSharedValue(1);
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    if (reduced) { entrance.value = 1; return; }
    entrance.value = 0;
    entrance.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [reduced, entrance]);

  useEffect(() => {
    // Short landscape windows also have the docked footer. Keep the OTP
    // cells themselves visible, not just the Verify button, when focused.
    if (!keyboardOpen && !(isOtp && compact && inputFocused)) return;
    const timer = setTimeout(() => {
      if (Platform.OS === 'web') {
        const field = document.activeElement;
        if (field instanceof HTMLInputElement) field.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else {
        scroll.current?.scrollToEnd({ animated: false });
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [keyboardOpen, isOtp, compact, inputFocused]);

  // Verification can fail while an IME is already open. Reveal the actual
  // inline alert instead of only nudging slots below the viewport.
  useEffect(() => {
    if (!feedbackId) return;
    const timer=setTimeout(()=>{
      if(Platform.OS==='web') document.getElementById(feedbackId)?.scrollIntoView({block:'nearest',inline:'nearest'});
      else if(keyboardOpen || height < 650) scroll.current?.scrollToEnd({animated:false});
    },100);
    return ()=>clearTimeout(timer);
  },[feedbackId,keyboardOpen,height]);

  const arrive = useAnimatedStyle(() => ({
    opacity: 0.88 + entrance.value * 0.12,
    transform: [{ translateY: 5 * (1 - entrance.value) }],
  }));

  const dockAction = compact && !!footer;

  return (
    <SafeAreaView style={[styles.safe, webHeight !== undefined && { maxHeight: webHeight }]} edges={['top', 'right', 'bottom', 'left']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View testID="auth-header-region" style={[styles.topBar, compact && styles.topBarCompact]}>
          <View style={styles.topInner}>
            <OnboardingHeader locale={locale} backLabel={backLabel} onBack={onBack} />
          </View>
        </View>

        <ScrollView
          ref={scroll}
          style={[styles.flex, styles.scrollViewport]}
          contentContainerStyle={[styles.scrollContent, !compact && styles.scrollCentered]}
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
              dense={compact}
              availableHeight={webHeight}
              samples={onboardingDialogueSamples}
              />
            </View>

            <Animated.View style={[styles.card, compact && styles.cardCompact, arrive]}>
              <View style={[styles.cardBody, compact && styles.cardBodyCompact]}>
                {children}
                {!keyboardOpen && resend}
              </View>
              {!dockAction && footer && (
                <View style={styles.cardFooter}>
                  {footer}
                </View>
              )}
            </Animated.View>
          </View>
        </ScrollView>

        {dockAction && (
          <View testID={keyboardOpen ? 'keyboard-action-region' : 'compact-action-region'} style={styles.compactFooter}>
            <View style={styles.compactFooterInner}>
              {keyboardOpen && resend}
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
    gap: space.sm,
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
    borderRadius: radius.panel,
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
    padding: space.md,
    gap: space.sm,
  },
  cardBody: {
    gap: space.base,
  },
  cardBodyCompact: { gap: space.sm },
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
