import type { PropsWithChildren } from 'react';

export function LaunchContent({ blocked, children }: PropsWithChildren<{ blocked: boolean }>) {
  return <div inert={blocked || undefined} aria-hidden={blocked || undefined}
    style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>{children}</div>;
}
