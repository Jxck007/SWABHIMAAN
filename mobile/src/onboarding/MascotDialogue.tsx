import { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { MascotGuide } from '../brand/MascotGuide';
import type { MascotEvent } from '../brand/mascot-types';
import { colors, space, type } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import { languageFonts, type Locale } from './copy';

const motion = require('../../assets/mascot/onboarding-player.json');

export type DialogueSample = { locale: Locale; text: string };

export function MascotDialogue({ locale, text, event = 'idle', auth = false, compact = false, revision, availableHeight, samples }: {
  locale: Locale; text: string; event?: MascotEvent; auth?: boolean; compact?: boolean; revision?: number; availableHeight?: number; samples?: readonly DialogueSample[];
}) {
  const reduced = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const focused = useIsFocused();
  const hideArtwork = compact && ((availableHeight ?? height) < 375 || fontScale > 1.35);
  const [measurement, setMeasurement] = useState<{ key: string; max: number }>({ key: '', max: 0 });
  const key = `${width}:${fontScale}`;
  const sampleHeight = measurement.key === key ? measurement.max : 0;
  // Reserve the longest full caption before a choice swaps the typewriter text.
  const fallback = Math.max(78, (width <= 365 ? 4 : 3) * styles.text.lineHeight * fontScale + 18);
  const bubbleMin = !compact && samples?.length ? { minHeight: Math.max(fallback, sampleHeight + 18) } : undefined;
  return <View style={styles.guide} testID="mascot-dialogue">
    {!hideArtwork && <View testID={auth ? 'auth-mascot' : 'onboarding-mascot'} aria-hidden importantForAccessibility="no-hide-descendants" style={styles.art}>
      <MascotGuide size={compact ? 58 : 85} source={focused ? motion : undefined} event={event} eventRevision={revision} />
    </View>}
    <View testID="mascot-bubble" style={[styles.bubble, compact && styles.compactBubble, bubbleMin]}>
      <DialogueText key={text} text={text} locale={locale} immediate={reduced || compact} auth={auth} />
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
function DialogueText({ text, locale, immediate, auth }: { text: string; locale: Locale; immediate: boolean; auth: boolean }) {
  const [visual, setVisual] = useState(immediate ? text : '');
  useEffect(() => {
    const Segmenter = (Intl as typeof Intl & { Segmenter?: GraphemeSegmenter }).Segmenter;
    // On runtimes without grapheme support, reveal instantly rather than split Tamil/Hindi characters.
    if (immediate || !Segmenter) { setVisual(text); return; }
    const pieces = [...new Segmenter(locale, { granularity: 'grapheme' }).segment(text)].map(item => item.segment);
    const duration = locale === 'en'
      ? Math.min(460, Math.max(170, pieces.length * 13))
      : Math.min(1050, Math.max(440, pieces.length * 24));
    let frame = 0;
    let start: number | undefined;
    let last = -1;
    setVisual('');
    const reveal = (time: number) => {
      start ??= time;
      const count = Math.min(pieces.length, Math.floor((time - start) * pieces.length / duration));
      if (last !== count) {
        last = count;
        setVisual(pieces.slice(0, count).join(''));
      }
      if (count < pieces.length) frame = requestAnimationFrame(reveal);
    };
    frame = requestAnimationFrame(reveal);
    return () => cancelAnimationFrame(frame);
  }, [immediate, locale, text]);
  const complete = immediate || visual === text;
  const font = { fontFamily: languageFonts(locale).regular };
  return <View>
    <Text testID={auth ? 'auth-helper' : 'dialogue-message'} accessibilityLanguage={locale} accessibilityLiveRegion="polite"
      style={[styles.text, font, !complete && styles.hiddenText]}>{text}</Text>
    {!complete && <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Text testID="dialogue-typing" style={[styles.text, font]}>{visual}</Text>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  guide: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  art: { overflow: 'hidden', justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  bubble: { flex: 1, justifyContent: 'center', minHeight: 78, backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: 1, borderRadius: 16, borderBottomLeftRadius: 5, paddingHorizontal: 13, paddingVertical: space.sm },
  compactBubble: { minHeight: 52, paddingVertical: 6 },
  sizers: { position: 'absolute', left: 13, right: 13, top: 8, opacity: 0, overflow: 'visible' },
  sizer: { position: 'absolute', left: 0, right: 0, top: 0 },
  hiddenText: { opacity: 0 },
  text: { ...type.body, fontSize: 14, lineHeight: 22, color: colors.text },
});
