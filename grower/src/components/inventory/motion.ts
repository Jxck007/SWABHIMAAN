import { useEffect, useRef, useState } from 'react';

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * A number that glides to its new value over 400 ms after a change the grower made.
 * The first value shows at once, and reduced motion jumps straight to the new value.
 */
export function useTweenedNumber(target: number, duration = 400) {
  const [shown, setShown] = useState(target);
  const from = useRef(target), frame = useRef(0);
  useEffect(() => {
    if (from.current === target) return;
    const start = from.current;
    from.current = target;
    if (reducedMotion()) { setShown(target); return; }
    const began = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - began) / duration), eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + (target - start) * eased));
      if (p < 1) frame.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [target, duration]);
  return shown;
}
