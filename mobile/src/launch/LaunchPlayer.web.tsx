import { useEffect, useRef } from 'react';
import type { AnimationItem } from 'lottie-web';
import { useTheme } from '../ui/theme';
import { launchArt } from './art';
import type { LaunchPlayerProps } from './types';

export function LaunchPlayer({ variant, ready, finished, failed }: LaunchPlayerProps) {
  const container = useRef<HTMLDivElement>(null);
  const dark = useTheme().scheme === 'dark';
  useEffect(() => {
    let mounted = true;
    let animation: AnimationItem | undefined;
    const start = async () => {
      try {
        const [{ default: lottie }, { default: source }] = await Promise.all([
          import('lottie-web'), variant === 'first'
            ? import('../../assets/launch/swabhimaan_first_launch.json')
            : import('../../assets/launch/swabhimaan_quick_logo_pop.json'),
        ]);
        if (!mounted || !container.current) return;
        // Lottie mutates input data during normalization; isolate retries and the next launch.
        animation = lottie.loadAnimation({ container: container.current, renderer: 'svg',
          animationData: launchArt(source, dark), autoplay: false, loop: false,
          rendererSettings: { progressiveLoad: false, preserveAspectRatio: 'xMidYMid meet' } });
        animation.addEventListener('DOMLoaded', () => { if (mounted) { ready(); animation?.play(); } });
        animation.addEventListener('data_failed', failed);
        animation.addEventListener('error', failed);
        animation.addEventListener('complete', finished);
      } catch { if (mounted) failed(); }
    };
    void start();
    return () => { mounted = false; animation?.destroy(); };
  }, [variant, dark, ready, finished, failed]);
  return <div aria-hidden ref={container} data-testid="launch-lottie" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />;
}
