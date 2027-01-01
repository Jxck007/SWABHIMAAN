import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { MascotGuide } from '../brand/MascotGuide';
import type { MascotEvent } from '../brand/mascot-types';
import { colors, space } from '../ui/tokens';
import { textStyle } from '../ui/typography';
import { useMotionPreference } from '../ui/useReducedMotion';
import { type Locale } from './copy';
import { fresh } from './fresh-theme';
import { anchoredMascot } from './anchoredMascot';

const motion = require('../../assets/mascot/onboarding-player.json');

export type DialogueSample = { locale: Locale; text: string };

/** The one mascot size on every question step, so the guide never seems to grow or shrink between steps. */
export const STEP_MASCOT = { regular: 96, small: 76 } as const;

export function MascotDialogue({ locale, text, event = 'idle', auth = false, compact = false, dense = false, revision, availableHeight, samples, freshTone=false, textOnly=false, art }: {
  locale: Locale; text: string; event?: MascotEvent; auth?: boolean; compact?: boolean; dense?: boolean; revision?: number; availableHeight?: number; samples?: readonly DialogueSample[]; freshTone?:boolean; textOnly?:boolean;
  /** Custom artwork (a role or sign-in pose) drawn at the fixed step size. It receives that size. */
  art?: (size: number) => ReactNode;
}) {
  const reduced = useMotionPreference();
  const { width, height, fontScale } = useWindowDimensions();
  const focused = useIsFocused();
  const smallGuide = dense || width <= 360;
  const hideArtwork = textOnly || compact && ((availableHeight ?? height) < 375 || fontScale > 1.35);
  const [measurement, setMeasurement] = useState<{ key: string; max: number }>({ key: '', max: 0 });
  const key = `${width}:${fontScale}`;
  const sampleHeight = measurement.key === key ? measurement.max : 0;
  // Reserve the longest full caption before a choice swaps the typewriter text.
  const body = textStyle('body', locale);
  const fallback = Math.max(smallGuide ? 52 : 68, 2 * (body.lineHeight ?? 24) * fontScale + 16);
  const artSize = freshTone ? (compact || smallGuide ? STEP_MASCOT.small : STEP_MASCOT.regular) : compact || smallGuide ? 54 : 85;
  const bubbleMin = !compact && samples?.length ? { minHeight: Math.max(fallback, sampleHeight + (smallGuide ? 14 : 18)) } : undefined;
  return <View style={[styles.guide, smallGuide && styles.smallGuide,textOnly&&styles.textOnly]} testID="mascot-dialogue">
    {!hideArtwork && <View testID={auth ? 'auth-mascot-slot' : 'onboarding-mascot'} aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.art, { width: artSize, height: artSize }]}>
      {art ? art(artSize) : <MascotGuide size={artSize} source={focused ? (freshTone?anchoredMascot:motion) : undefined} event={event} eventRevision={revision} />}
      {freshTone && <View style={styles.groundShadow} />}
    </View>}
    <View testID="mascot-bubble" style={[styles.bubble,freshTone&&styles.freshBubble, (compact || smallGuide) && styles.compactBubble, bubbleMin,textOnly&&styles.plainBubble]}>
      {/* Speech-bubble tail pointing back at the mascot. */}
      {!textOnly && !hideArtwork && <View aria-hidden pointerEvents="none" style={[styles.tail, freshTone && styles.freshTail]} />}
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
          style={[styles.text, textStyle('body', sample.locale), styles.sizer]}>{sample.text}</Text>)}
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
  const font = textStyle('body', locale);
  return <View>
    <Text testID={auth ? 'auth-helper' : 'dialogue-message'} accessibilityLanguage={locale} accessibilityLiveRegion="polite"
      style={[styles.text,freshTone&&styles.freshText, font, !complete && styles.hiddenText]}>{text}</Text>
    {!complete && <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Text testID="dialogue-typing" style={[styles.text,freshTone&&styles.freshText, font]}>{visual}</Text>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  guide: { flexDirection: 'row', alignItems: 'center', gap: space.md + 2 },
  smallGuide: { gap: space.sm },
  textOnly:{alignItems:'stretch'},freshBubble:{backgroundColor:fresh.surface,borderColor:fresh.edge,borderRadius:20,borderBottomLeftRadius:20},
  plainBubble:{backgroundColor:'transparent',borderWidth:0,minHeight:0,paddingHorizontal:0,paddingVertical:0,borderRadius:0},freshText:{color:fresh.ink},
  art: { justifyContent: 'flex-end', alignItems: 'center', flexShrink: 0, alignSelf: 'flex-end' },
  // Soft ground shadow so the mascot stands on the page instead of floating.
  groundShadow: { position: 'absolute', bottom: 0, width: '62%', height: 8, borderRadius: 999, backgroundColor: colors.text, opacity: 0.08, zIndex: -1 },
  tail: { position: 'absolute', left: -7, top: '50%', marginTop: -7, width: 14, height: 14, backgroundColor: colors.surface,
    borderLeftWidth: 1, borderBottomWidth: 1, borderColor: colors.border, transform: [{ rotate: '45deg' }] },
  freshTail: { backgroundColor: fresh.surface, borderColor: fresh.edge },
  bubble: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 68, backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: 1, borderRadius: 16, borderBottomLeftRadius: 5, paddingHorizontal: 13, paddingVertical: space.sm },
  compactBubble: { minHeight: 52, paddingVertical: 6 },
  sizers: { position: 'absolute', left: 13, right: 13, top: 8, opacity: 0, overflow: 'visible' },
  sizer: { position: 'absolute', left: 0, right: 0, top: 0 },
  hiddenText: { opacity: 0 },
  text: { color: colors.text },
});
