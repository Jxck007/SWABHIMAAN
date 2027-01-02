import { useThemedStyles } from '../ui/theme';
import type { ThemeColors } from '../ui/tokens';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { MascotGuide } from '../brand/MascotGuide';
import type { MascotEvent } from '../brand/mascot-types';
import { space, type } from '../ui/tokens';
import { useMotionPreference } from '../ui/useReducedMotion';
import { languageFonts, type Locale } from './copy';
import { freshOf } from './fresh-theme';
import { anchoredMascot } from './anchoredMascot';

const motion = require('../../assets/mascot/onboarding-player.json');

export type DialogueSample = { locale: Locale; text: string };

export function MascotDialogue({ locale, text, event = 'idle', auth = false, compact = false, dense = false, revision, availableHeight, samples, freshTone=false, textOnly=false }: {
  locale: Locale; text: string; event?: MascotEvent; auth?: boolean; compact?: boolean; dense?: boolean; revision?: number; availableHeight?: number; samples?: readonly DialogueSample[]; freshTone?:boolean; textOnly?:boolean;
}) {
  const styles = useThemedStyles(createStyles);

  const reduced = useMotionPreference();
  const { width, height, fontScale } = useWindowDimensions();
  const focused = useIsFocused();
  const smallGuide = dense || width <= 360;
  const hideArtwork = textOnly || compact && ((availableHeight ?? height) < 375 || fontScale > 1.35);
  const [measurement, setMeasurement] = useState<{ key: string; max: number }>({ key: '', max: 0 });
  const key = `${width}:${fontScale}`;
  const sampleHeight = measurement.key === key ? measurement.max : 0;
  // Reserve the longest full caption before a choice swaps the typewriter text.
  const fallback = Math.max(smallGuide ? 52 : 68, 2 * styles.text.lineHeight * fontScale + 16);
  const bubbleMin = !compact && samples?.length ? { minHeight: Math.max(fallback, sampleHeight + (smallGuide ? 14 : 18)) } : undefined;
  return <View style={[styles.guide, smallGuide && styles.smallGuide,textOnly&&styles.textOnly]} testID="mascot-dialogue">
    {!hideArtwork && <View testID={auth ? 'auth-mascot' : 'onboarding-mascot'} aria-hidden importantForAccessibility="no-hide-descendants" style={styles.art}>
      <MascotGuide size={freshTone?(compact||smallGuide?72:100):compact||smallGuide?54:85} source={focused ? (freshTone?anchoredMascot:motion) : undefined} event={event} eventRevision={revision} />
    </View>}
    <View testID="mascot-bubble" style={[styles.bubble,freshTone&&styles.freshBubble, (compact || smallGuide) && styles.compactBubble, bubbleMin,textOnly&&styles.plainBubble]}>
      <DialogueText key={locale + ':' + text} text={text} locale={locale} motionPreference={reduced}
        immediate={compact || !focused || auth} speech={!freshTone&&event === 'languageSpeak'} auth={auth} freshTone={freshTone} />
      {!compact && !!samples?.length && <View aria-hidden pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.sizers}>
        {samples.map((sample, i) => <Text key={sample.locale + ':' + i}
          onLayout={event => {
            const height = Math.ceil(event.nativeEvent.layout.height);
            setMeasurement(old => {
              const max = old.key === key ? Math.max(old.max, height) : height;
              return old.key === key && max === old.max ? old : { key, max };
            });
          }}
          style={[styles.text, styles.sizer, { fontFamily: languageFonts(sample.locale).regular }]}>{sample.text}</Text>)}
      </View>}
    </View>
  </View>;
}
type GraphemeSegmenter = new (locale: string, options: { granularity: 'grapheme' }) => {
  segment(text: string): Iterable<{ segment: string }>;
};
function DialogueText({ text, locale, motionPreference, immediate, speech, auth, freshTone }: {
  text: string; locale: Locale; motionPreference: boolean | null; immediate: boolean; speech: boolean; auth: boolean; freshTone:boolean;
}) {
  const styles = useThemedStyles(createStyles);

  // The keyed instance represents a single semantic message, not viewport state.
  // Completing a reveal (keyboard, reduced motion, blur, or time) is irreversible.
  const done = useRef(immediate || motionPreference === true);
  const [visual, setVisual] = useState(done.current ? text : '');
  useEffect(() => {
    if (done.current) return;
    const finish = () => { done.current = true; setVisual(text); };
    if (immediate || motionPreference === true) { finish(); return; }
    if (motionPreference === null) return; // Wait briefly for the actual preference.
    const Segmenter = (Intl as typeof Intl & { Segmenter?: GraphemeSegmenter }).Segmenter;
    if (!Segmenter) { finish(); return; }
    const pieces = [...new Segmenter(locale, { granularity: 'grapheme' }).segment(text)].map(item => item.segment);
    // Approved language-speaking Lottie clip is 40 frames at 30fps.
    // Keep the typewriter within that one bounded mouth-gesture cue.
    const duration = speech ? 1200 : locale === 'en'
      ? Math.min(460, Math.max(170, pieces.length * 13))
      : Math.min(760, Math.max(320, pieces.length * 22));
    let frame = 0;
    let start: number | undefined;
    let last = -1;
    const reveal = (time: number) => {
      start ??= time;
      const count = Math.min(pieces.length, Math.floor((time - start) * pieces.length / duration));
      if (count >= pieces.length) { finish(); return; }
      if (last !== count) {
        last = count;
        setVisual(pieces.slice(0, count).join(''));
      }
      frame = requestAnimationFrame(reveal);
    };
    frame = requestAnimationFrame(reveal);
    return () => cancelAnimationFrame(frame);
  }, [immediate, locale, motionPreference, speech, text]);
  const complete = done.current || immediate || motionPreference === true || visual === text;
  const font = { fontFamily: languageFonts(locale).regular };
  return <View>
    <Text testID={auth ? 'auth-helper' : 'dialogue-message'} accessibilityLanguage={locale} accessibilityLiveRegion="polite"
      style={[styles.text,freshTone&&styles.freshText, font, !complete && styles.hiddenText]}>{text}</Text>
    {!complete && <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Text testID="dialogue-typing" style={[styles.text,freshTone&&styles.freshText, font]}>{visual}</Text>
    </View>}
  </View>;
}

const createStyles = (colors: ThemeColors) => {
  const fresh = freshOf(colors);
  return StyleSheet.create({
  guide: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  smallGuide: { gap: space.sm },
  textOnly:{alignItems:'stretch'},freshBubble:{backgroundColor:fresh.surface,borderColor:fresh.edge,borderRadius:20},
  plainBubble:{backgroundColor:'transparent',borderWidth:0,minHeight:0,paddingHorizontal:0,paddingVertical:0,borderRadius:0},freshText:{color:fresh.muted},
  art: { overflow: 'hidden', justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  bubble: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 68, backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: 1, borderRadius: 16, borderBottomLeftRadius: 5, paddingHorizontal: 13, paddingVertical: space.sm },
  compactBubble: { minHeight: 52, paddingVertical: 6 },
  sizers: { position: 'absolute', left: 13, right: 13, top: 8, opacity: 0, overflow: 'visible' },
  sizer: { position: 'absolute', left: 0, right: 0, top: 0 },
  hiddenText: { opacity: 0 },
  text: { ...type.body, fontSize: 14, lineHeight: 22, color: colors.text },
});
};
