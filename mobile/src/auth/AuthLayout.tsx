import { freshOf } from '../onboarding/fresh-theme';
import { useThemedStyles } from '../ui/theme';
import type { ThemeColors } from '../ui/tokens';
import { type PropsWithChildren, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { useFocusEffect, useLocalSearchParams, usePathname } from 'expo-router';
import { languageFonts, type Locale } from '../onboarding/copy';
import { MascotDialogue } from '../onboarding/MascotDialogue';
import { FreshChrome } from '../onboarding/FreshChrome';
import { FreshHeroSlot,useFreshScene } from '../onboarding/FreshSceneHost';
import { size, space, type } from '../ui/tokens';
import { FreshAuthPose } from '../onboarding/FreshScene';
import { useFreshArrival } from '../onboarding/FreshArrival';
import { useKeyboardViewport } from './useKeyboardViewport';
import { entryFrom } from './state';

const growerThemeOf = (fresh: ReturnType<typeof freshOf>) => ({
  bg: fresh.cream,
  topBar: fresh.cream,
  card: fresh.surface,
  cardBorder: fresh.edge,
  divider: fresh.edge,
  text: fresh.ink,
} as const);

type Props = PropsWithChildren<{
  locale: Locale; title: string; helper: string; backLabel: string; onBack: () => void;
  inputFocused: boolean; footer: ReactNode; verified?: boolean; resendAction?: ReactNode; feedbackId?: string; pending?:boolean;
}>;
export function AuthLayout({ children, locale, title, helper, backLabel, onBack, inputFocused, footer, verified = false, resendAction, feedbackId, pending=false }: Props) {
  const styles = useThemedStyles(createStyles);

  const { keyboardOpen, webHeight } = useKeyboardViewport(inputFocused);
  const { fontScale, height } = useWindowDimensions();
  const { entry: rawEntry } = useLocalSearchParams<{ entry?: string }>();
  const entry = entryFrom(rawEntry);
  const isOtp = usePathname().endsWith('/otp');
  const completed = (entry === 'trade' ? 2 : 0) + Number(isOtp) + Number(isOtp && verified);
  const resend = resendAction ? <View testID="otp-resend-region">{resendAction}</View> : null;
  const compact = keyboardOpen || height < 650;
  // Long Tamil copy on a short phone must still reach Resend, so only lock what already fits.
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);
  const lockOtpScroll = isOtp && !verified && height >= 520 && content <= viewport + 1;
  const showArtwork=!keyboardOpen&&fontScale<=1.35;
  const {height:stageHeight,setQuiet}=useFreshScene();
  const poseSize=Math.floor(stageHeight*.755);
  useFocusEffect(useCallback(()=>{setQuiet(!verified&&(inputFocused||pending||keyboardOpen));return()=>setQuiet(false)},[setQuiet,verified,inputFocused,pending,keyboardOpen]));

  const fonts = languageFonts(locale, Platform.OS === 'web');
  const arrive=useFreshArrival(isOtp?4:3);
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    // Only scroll when the viewport is genuinely too short to show the OTP cells.
    if (lockOtpScroll) {
      scroll.current?.scrollTo({ y: 0, animated: false });
      return;
    }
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
  }, [keyboardOpen, isOtp, compact, inputFocused, lockOtpScroll]);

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

  const dockAction = !!footer;

  return (
    <SafeAreaView style={[styles.safe, !showArtwork&&styles.opaque, webHeight !== undefined && { maxHeight: webHeight }]} edges={['top', 'right', 'bottom', 'left']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View testID="auth-header-region">
          <FreshChrome locale={locale} backLabel={backLabel} onBack={verified ? undefined : onBack} flow={entry==='trade'?'onboarding':'returning'} completed={completed} compact={keyboardOpen}/>
        </View>
        {showArtwork&&<FreshHeroSlot><FreshAuthPose pose={isOtp?(verified?'confirmed':'shield'):'phone'} size={poseSize} engaged={!verified&&inputFocused} pending={!verified&&pending}/></FreshHeroSlot>}

        <ScrollView
          ref={scroll}
          onLayout={event => setViewport(event.nativeEvent.layout.height)}
          onContentSizeChange={(_, value) => setContent(value)}
          scrollEnabled={!lockOtpScroll}
          bounces={!lockOtpScroll}
          overScrollMode={lockOtpScroll ? 'never' : 'auto'}
          showsVerticalScrollIndicator={!lockOtpScroll}
          style={[styles.flex, styles.scrollViewport, lockOtpScroll && (Platform.OS === 'web' ? ({ overflowY: 'hidden', overscrollBehavior: 'none' } as unknown as ViewStyle) : styles.scrollViewport)]}
          contentContainerStyle={[styles.scrollContent, !compact && styles.scrollCentered, lockOtpScroll && styles.lockedContent]}
          keyboardShouldPersistTaps={keyboardOpen ? 'always' : 'handled'}
          keyboardDismissMode={keyboardOpen ? 'none' : Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          <View style={[styles.column, compact && styles.columnCompact]} {...(Platform.OS === 'web' ? { lang: locale } : {})}>
            <View style={[styles.bodyFlow,compact&&styles.bodyFlowCompact]}>
            <View style={[styles.headingSlot, !keyboardOpen && { minHeight: 36 * fontScale }]}>
              <Text accessibilityRole="header" accessibilityLanguage={locale} style={[styles.heading, isOtp&&styles.otpHeading,{ fontFamily: fonts.strong }]}>
                {title}
              </Text>
            </View>

            <View style={[styles.guideColumn,isOtp&&styles.otpGuide]}>
              <MascotDialogue freshTone textOnly locale={locale} text={helper} auth
                event={isOtp ? 'otpArrival' : 'phoneGesture'} compact={keyboardOpen}
                dense={compact} availableHeight={webHeight} />
            </View>

            <Animated.View testID="fresh-auth-card" style={[styles.card, compact && styles.cardCompact, arrive]}>
              <View style={[styles.cardBody, compact && styles.cardBodyCompact]}>
                {children}
                {(!keyboardOpen || isOtp) && resend}
              </View>
              {!dockAction && footer && (
                <View style={styles.cardFooter}>
                  {footer}
                </View>
              )}
            </Animated.View>
            </View>
          </View>
        </ScrollView>

        {dockAction && (
          <View testID={keyboardOpen ? 'keyboard-action-region' : 'auth-action-region'} style={styles.compactFooter}>
            <View style={styles.compactFooterInner}>
              {keyboardOpen && !isOtp && resend}
              {footer}
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => {
  const growerTheme = growerThemeOf(freshOf(colors));
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor:'transparent' },opaque:{backgroundColor:growerTheme.bg},
  flex: { flex: 1, minHeight: 0 },
  scrollViewport: { overflow: 'hidden' },
  scrollContent: { flexGrow: 1 },
  lockedContent: { flexGrow: 1, justifyContent: 'center' },
  scrollCentered: { justifyContent: 'flex-start' },
  column: {
    width: '100%',
    flexGrow:1,
    maxWidth:size.contentMax,
    alignSelf: 'center',
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
    gap: space.sm,
  },
  columnCompact: {
    flexGrow:0,paddingVertical: space.xs,
    gap: 2,
  },
  bodyFlow:{flexGrow:1,gap:space.md},bodyFlowCompact:{flexGrow:0,gap:space.xs},
  headingSlot: { justifyContent: 'center' },
  // Match the 24dp inset / 480dp max onboarding guide without squeezing the form card.
  guideColumn: { width: '100%', maxWidth: 448, alignSelf: 'center' },
  otpGuide:{alignItems:'center'},otpHeading:{textAlign:'center'},
  heading: {
    ...type.headline,
    fontSize:27,
    lineHeight:34,
    color: growerTheme.text,
    textAlign:'center',
  },
  card: {
    backgroundColor: growerTheme.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: growerTheme.cardBorder,
    padding: space.base,
    gap: space.base,
    shadowColor: '#142b22',
    shadowOpacity: 0.035,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  cardCompact: {
    padding: space.sm + 2,
    gap: space.xs,
  },
  cardBody: {
    gap: space.base,
  },
  cardBodyCompact: { gap: space.xs },
  cardFooter: {
    borderTopWidth: 0,
    borderTopColor: growerTheme.divider,
    paddingTop: space.xs,
  },
  compactFooter: {
    width: '100%',
    backgroundColor: growerTheme.topBar,
    borderTopWidth: 1,
    borderTopColor:'transparent',
    paddingTop:space.md,
    paddingBottom:space.lg,
  },
  compactFooterInner: {
    width: '100%',
    maxWidth:size.contentMax,
    alignSelf: 'center',
    paddingHorizontal:space.xl,
    gap:space.xs,
  },
});
};
