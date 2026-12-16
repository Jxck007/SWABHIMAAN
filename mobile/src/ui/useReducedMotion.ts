import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

export function useMotionPreference() {
  // Until preference is known, avoid starting any animation.
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const query = window.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => setReduced(query.matches);
      update();
      query.addEventListener('change', update);
      return () => query.removeEventListener('change', update);
    }
    let mounted = true;
    let changed = false;
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      changed = true;
      setReduced(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted && !changed) setReduced(value);
    }).catch(() => { if (mounted && !changed) setReduced(true); });
    return () => { mounted = false; sub.remove(); };
  }, []);
  return reduced;
}

export function useReducedMotion() {
  return useMotionPreference() ?? true;
}
