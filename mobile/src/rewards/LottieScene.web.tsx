import type { AnimationItem } from 'lottie-web';
import { useEffect, useRef } from 'react';
import type { LottieFile } from './coin-lottie';

/** Plays once and rests on the last frame, or goes straight to it. `loop` keeps playing. */
export function LottieScene({ source, atEnd, loop = false }: { source: LottieFile; atEnd: boolean; loop?: boolean }) {
  const host = useRef<HTMLDivElement>(null), player = useRef<AnimationItem | undefined>(undefined), end = useRef(atEnd);
  useEffect(() => {
    end.current = atEnd;
    if (atEnd) player.current?.goToAndStop(source.op - 1, true);
  }, [atEnd, source]);
  useEffect(() => {
    if (!host.current) return;
    // Loaded here because lottie-web needs a browser, and not with import(): a late chunk makes a demo build reload the page.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const lottie = require('lottie-web') as typeof import('lottie-web').default;
    // Lottie changes the data it is given, so it gets its own copy.
    const item = lottie.loadAnimation({ container: host.current, renderer: 'svg', animationData: structuredClone(source), autoplay: false, loop });
    player.current = item;
    if (end.current) item.goToAndStop(source.op - 1, true); else item.play();
    return () => { item.destroy(); player.current = undefined; };
  }, [loop, source]);
  return <div ref={host} data-testid="lottie-scene" style={{ position: 'absolute', inset: 0 }}/>;
}
