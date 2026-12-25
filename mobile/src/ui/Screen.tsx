import type { PropsWithChildren, Ref } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, size, space } from './tokens';

export function Screen({ children, horizontalPadding = space.xl, scrollRef }: PropsWithChildren<{ horizontalPadding?: number; scrollRef?: Ref<ScrollView> }>) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={[styles.column, { paddingHorizontal: horizontalPadding }]}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  column: { flexGrow: 1, width: '100%', maxWidth: size.contentMax, alignSelf: 'center' },
});
