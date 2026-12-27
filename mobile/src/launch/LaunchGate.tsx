import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePathname } from 'expo-router';
import { type PropsWithChildren, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LaunchContent } from './LaunchContent';
import { languageFonts } from '../onboarding/copy';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { colors, space, type } from '../ui/tokens';
import { useMotionPreference } from '../ui/useReducedMotion';
import { LaunchVisibility } from './visibility';
import { LaunchPlayer } from './LaunchPlayer';

export const launchSeenKey = 'swabhimaan.launch.seen.v2';
const startupBudget = 240;
const launchCanvas = colors.canvas;
const handoffMs = 110;
const loadBudget = 3500;
const playbackBudget = { first: 6000, returning: 2800 };
const skipCopy = { en: 'Skip intro', ta: 'அறிமுகத்தைத் தவிர்க்கவும்', hi: 'परिचय छोड़ें' };
type InstallState = 'checking' | 'first' | 'returning' | 'unknown';

export function LaunchGate({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const preference = useMotionPreference();
  const { locale, preferencesReady } = useOnboardingPreferences();
  const [install, setInstall] = useState<InstallState>('checking');
  const [startupExpired, setStartupExpired] = useState(false);
  const [done, setDone] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [handingOff, setHandingOff] = useState(false);
  const { bottom } = useSafeAreaInsets();
  const finish = useCallback(() => setDone(true), []);
  const ready = useCallback(() => setPlaying(true), []);
  const revealWelcome = useCallback(() => setHandingOff(true), []);

  useEffect(() => {
    if (!handingOff || done) return;
    // Let the opaque canvas cover the final renderer frame before removing it.
    const timer = setTimeout(finish, handoffMs);
    return () => clearTimeout(timer);
  }, [done, finish, handingOff]);

  useEffect(() => {
    if (pathname !== '/') finish();
  }, [finish, pathname]);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => { if (active) setStartupExpired(true); }, startupBudget);
    void AsyncStorage.getItem(launchSeenKey).then(value => {
      if (active) setInstall(value === 'yes' ? 'returning' : 'first');
    }).catch(() => { if (active) setInstall('unknown'); });
    return () => { active = false; clearTimeout(timer); };
  }, []);

  const selected = pathname === '/' && !done && preference === false &&
    (install === 'first' || install === 'returning') ? install : null;
  const pending = pathname === '/' && !done && !startupExpired &&
    (install === 'checking' || preference === null) && preference !== true && install !== 'unknown';
  const blocked = pending || selected !== null || (!preferencesReady && !startupExpired);
  useEffect(() => {
    if (startupExpired && (install === 'checking' || preference === null)) finish();
    if (preference === true || install === 'unknown') finish();
  }, [finish, install, preference, startupExpired]);
  useEffect(() => {
    if (!selected || handingOff) return;
    // Separate load timeout vs playback timeout so slow mobile networks
    // never cut off the apple logo animation mid-draw after it starts.
    const budget = playing ? playbackBudget[selected] : loadBudget;
    const timer = setTimeout(finish, budget);
    return () => clearTimeout(timer);
  }, [finish, handingOff, playing, selected]);
  useEffect(() => {
    if (!blocked && pathname === '/' && install === 'first') {
      // This flag remembers only that the introduction reached Welcome, never authentication.
      void AsyncStorage.setItem(launchSeenKey, 'yes').catch(() => {});
    }
  }, [blocked, install, pathname]);

  return <View style={styles.root}>
    <LaunchContent blocked={blocked}><LaunchVisibility.Provider value={!blocked}>{children}</LaunchVisibility.Provider></LaunchContent>
    {blocked && <SafeAreaView testID={selected ? 'launch-' + selected : 'launch-preparing'} style={styles.overlay}>
      <View testID={playing ? 'launch-playing' : undefined} pointerEvents="none"
        style={StyleSheet.absoluteFill} aria-hidden importantForAccessibility="no-hide-descendants">
        {selected && <LaunchPlayer variant={selected} ready={ready} finished={revealWelcome} failed={finish} />}
      </View>
      {(preferencesReady||startupExpired)&&<Pressable accessibilityRole="button" onPress={finish} testID="launch-skip" style={[styles.skip, { bottom: bottom + space.sm }]}>
        <Text style={[styles.skipText, { fontFamily: languageFonts(locale).strong }]}>{skipCopy[locale]}</Text>
      </Pressable>}
      {handingOff && <View testID="launch-handoff" pointerEvents="none" aria-hidden collapsable={false}
        importantForAccessibility="no-hide-descendants" style={styles.handoff} />}
    </SafeAreaView>}
  </View>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: launchCanvas, alignItems: 'center', justifyContent: 'center' },
  skip: { position: 'absolute', right: space.md, paddingHorizontal: space.base, minHeight: 48, borderRadius: 24, backgroundColor: launchCanvas,
    alignItems: 'center', justifyContent: 'center' },
  handoff: { ...StyleSheet.absoluteFillObject, zIndex: 1, backgroundColor: launchCanvas },
  skipText: { ...type.caption, color: colors.primary },
});
