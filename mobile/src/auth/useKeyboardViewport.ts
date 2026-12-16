import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

export function useKeyboardViewport(inputFocused: boolean) {
  const [nativeOpen, setNativeOpen] = useState(false);
  const [webHeight, setWebHeight] = useState<number | undefined>();
  const resting = useRef(0);
  const keyboardVisible = useRef(false);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const viewport = window.visualViewport;
      const update = () => {
        const height = viewport?.height ?? window.innerHeight;
        const scale = viewport?.scale ?? 1;
        // Resend or Verify may take focus on pointer-down, before onPress. Keep the
        // keyboard layout mounted until the viewport actually returns to its resting height.
        const wasOpen = keyboardVisible.current;
        if (!inputFocused && !wasOpen) resting.current = height;
        const delta = Math.max(window.innerHeight, resting.current) - height;
        const open = (inputFocused || wasOpen) && Math.abs(scale - 1) < 0.05 && delta > 120;
        keyboardVisible.current = open;
        if (!open && !inputFocused) resting.current = height;
        setWebHeight(open ? Math.floor(height) : undefined);
      };
      update();
      viewport?.addEventListener('resize', update);
      window.addEventListener('resize', update);
      return () => { viewport?.removeEventListener('resize', update); window.removeEventListener('resize', update); };
    }
    setNativeOpen(Keyboard.isVisible());
    const will = Platform.OS === 'ios';
    const show = Keyboard.addListener(will ? 'keyboardWillShow' : 'keyboardDidShow', () => setNativeOpen(true));
    const hide = Keyboard.addListener(will ? 'keyboardWillHide' : 'keyboardDidHide', () => setNativeOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, [inputFocused]);
  return { keyboardOpen: nativeOpen || webHeight !== undefined, webHeight };
}
