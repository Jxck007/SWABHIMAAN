// The browser specialization uses WebGL. Native keeps the shared no-dependency fallback.
export function GiftMedia(_props: {
  phase: 'sealed' | 'opening' | 'revealed';
  reduced: boolean;
  onReady: (ready: boolean) => void;
}) {
  return null;
}
