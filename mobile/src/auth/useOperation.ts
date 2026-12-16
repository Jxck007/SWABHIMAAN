import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

export function useOperation<K extends string>() {
  const [pending, setPending] = useState<K | null>(null);
  const active = useRef<AbortController | null>(null);
  useFocusEffect(useCallback(() => {
    setPending(null);
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, []));
  async function run(kind: K, runTask: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPending(kind);
    try { await runTask(controller.signal); }
    finally {
      if (active.current === controller) {
        active.current = null;
        setPending(null);
      }
    }
  }
  return { pending, run };
}
