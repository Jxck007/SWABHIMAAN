import type { PropsWithChildren } from 'react';
import { View } from 'react-native';

export function LaunchContent({ blocked, children }: PropsWithChildren<{ blocked: boolean }>) {
  return <View style={{ flex: 1 }} pointerEvents={blocked ? 'none' : 'auto'}
    importantForAccessibility={blocked ? 'no-hide-descendants' : 'auto'}>{children}</View>;
}
