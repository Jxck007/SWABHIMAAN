import { useState, type PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';

const STEPS = 6;

/** A soft fade made of stacked bands, so it works on every platform without a gradient library. */
function Fade({ color, side }: { color: string; side: 'left' | 'right' }) {
  return <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants"
    style={[styles.fade, side === 'right' ? styles.right : styles.left, { flexDirection: side === 'right' ? 'row' : 'row-reverse' }]}>
    {Array.from({ length: STEPS }, (_, i) => <View key={i} style={{ flex: 1, backgroundColor: color, opacity: ((i + 1) / STEPS) ** 1.4 }} />)}
  </View>;
}

/**
 * A horizontal row of chips that shows a fade at the edge while more chips are hidden,
 * so people can tell the row scrolls instead of thinking the last chip is cut off.
 */
export function FadeEdgeScroll({ color, children, onScroll, onLayout, onContentSizeChange, ...rest }: PropsWithChildren<ScrollViewProps & { color: string }>) {
  const [view, setView] = useState(0);
  const [content, setContent] = useState(0);
  const [x, setX] = useState(0);
  const moreRight = content - view - x > 4;
  const moreLeft = x > 4;
  return <View style={styles.wrap}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={32} {...rest}
      onLayout={event => { setView(event.nativeEvent.layout.width); onLayout?.(event); }}
      onContentSizeChange={(w, h) => { setContent(w); onContentSizeChange?.(w, h); }}
      onScroll={event => { setX(event.nativeEvent.contentOffset.x); onScroll?.(event); }}>
      {children}
    </ScrollView>
    {moreLeft && <Fade color={color} side="left" />}
    {moreRight && <Fade color={color} side="right" />}
  </View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  fade: { position: 'absolute', top: 0, bottom: 0, width: 28 },
  right: { right: 0 },
  left: { left: 0 },
});
