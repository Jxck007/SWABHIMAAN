import { type PropsWithChildren, type ReactNode, useEffect, useRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space } from './tokens';

export function OnboardingLayout({ children, footer, webHeight, compactKeyboard = false, previewChrome, headerChrome }: PropsWithChildren<{
  footer: ReactNode; webHeight?: number; compactKeyboard?: boolean; previewChrome?: ReactNode; headerChrome?: ReactNode;
}>) {
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    if (!compactKeyboard) return;
    const timer = setTimeout(() => {
      if (Platform.OS === 'web') {
        const field = document.activeElement;
        if (field instanceof HTMLInputElement) field.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else {
        scroll.current?.scrollToEnd({ animated: false });
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [compactKeyboard]);

  return (
    <SafeAreaView style={[styles.safe, webHeight !== undefined && { maxHeight: webHeight }]} edges={['top', 'right', 'bottom', 'left']}>
      {previewChrome}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {headerChrome && <View testID="auth-header-region" style={[styles.column, styles.headerChrome, compactKeyboard && styles.compactHeader]}>{headerChrome}</View>}
        <ScrollView ref={scroll} style={[styles.flex, styles.scrollViewport]} contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps={compactKeyboard ? 'always' : 'handled'}
          keyboardDismissMode={compactKeyboard ? 'none' : Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
          <View style={[styles.column, styles.grow]}>
            {children}
            {!compactKeyboard && <View style={styles.footer}>{footer}</View>}
          </View>
        </ScrollView>
        {compactKeyboard && <View testID="keyboard-action-region" style={[styles.column, styles.compactFooter]}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  flex: { flex: 1, minHeight: 0 },
  scrollViewport: { overflow: 'hidden' },
  scrollContent: { flexGrow: 1 },
  column: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: space.xl },
  grow: { flexGrow: 1 },
  headerChrome: { backgroundColor: colors.canvas, paddingTop: space.lg },
  compactHeader: { paddingTop: space.xs },
  compactFooter: { backgroundColor: colors.canvas, paddingTop: space.xs, paddingBottom: space.sm,
    borderTopWidth: 1, borderTopColor: colors.border },
  footer: { marginTop: 'auto', paddingTop: space.xl, paddingBottom: space.xl },
});
