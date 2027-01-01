import { type ThemeColors, size, space } from './tokens';
import { useThemedStyles } from './theme';
import type { PropsWithChildren, Ref } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function Screen({ children, horizontalPadding = space.xl, scrollRef }: PropsWithChildren<{ horizontalPadding?: number; scrollRef?: Ref<ScrollView> }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={[styles.column, { paddingHorizontal: horizontalPadding }]}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  column: { flexGrow: 1, width: '100%', maxWidth: size.contentMax, alignSelf: 'center' },
});
