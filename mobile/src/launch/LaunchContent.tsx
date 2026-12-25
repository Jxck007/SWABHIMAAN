import { useEffect, useRef, type PropsWithChildren } from 'react';
import { Platform, View } from 'react-native';

export function LaunchContent({ blocked, children }: PropsWithChildren<{ blocked: boolean }>) {
  const content=useRef<View>(null);
  useEffect(()=>{
    if(Platform.OS!=='web') return;
    const node=content.current as unknown as HTMLElement|null;
    if(node) node.inert=blocked;
    return ()=>{if(node)node.inert=false;};
  },[blocked]);
  return <View ref={content} style={{ flex: 1 }} pointerEvents={blocked ? 'none' : 'auto'}
    aria-hidden={blocked} accessibilityElementsHidden={blocked}
    importantForAccessibility={blocked ? 'no-hide-descendants' : 'auto'}>{children}</View>;
}
