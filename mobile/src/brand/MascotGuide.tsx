import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { MascotStage, mascotLayerStyle } from './MascotStage';
import type { MascotGuideProps } from './mascot-types';
import { cues, holdsPose, segments, type Segment } from './mascot-playback';
import { useReducedMotion } from '../ui/useReducedMotion';

export function MascotGuide({ source, event, eventRevision, ...stage }: MascotGuideProps) {
  const reduced = useReducedMotion();
  // Mount the runtime only when an approved native source is actually provided.
  return source && !reduced
    ? <NativePlayer source={source} event={event} eventRevision={eventRevision} {...stage} />
    : <MascotStage {...stage} />;
}

type PlayerProps = MascotGuideProps & { source: NonNullable<MascotGuideProps['source']> };

function NativePlayer({ source, event = 'idle', eventRevision = 0, ...stage }: PlayerProps) {
  const ref = useRef<LottieView>(null);
  const [loadedSource, setLoadedSource] = useState<PlayerProps['source']>();
  const [failedSource, setFailedSource] = useState<PlayerProps['source']>();
  const ready = loadedSource === source && failedSource !== source;
  const selected = cues[event];
  const current = useRef<Segment>(selected);
  const finished = useRef(false);
  const play = useCallback((segment: Segment) => {
    current.current = segment; finished.current = false;
    const [from, to] = segments[segment];
    ref.current?.play(from, to - 1);
    if (AppState.currentState !== 'active') ref.current?.pause();
  }, []);
  useEffect(() => {
    if (ready) play(selected);
  }, [eventRevision, play, ready, selected]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') ref.current?.pause();
      else if (!finished.current) ref.current?.resume();
    });
    return () => subscription.remove();
  }, []);
  return (
    <MascotStage active={ready} {...stage}>
      {failedSource !== source && (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={mascotLayerStyle}>
        <LottieView ref={ref} source={source} autoPlay={false} loop={false}
          onAnimationLoaded={() => setLoadedSource(source)}
          onAnimationFailure={() => setFailedSource(source)}
          onAnimationFinish={cancelled => { if (!cancelled && ready) {
              finished.current = true;
              if (!holdsPose(current.current)) play('idle');
            } }}
          style={[mascotLayerStyle, { opacity: ready ? 1 : 0 }]} />
        </View>
      )}
    </MascotStage>
  );
}
