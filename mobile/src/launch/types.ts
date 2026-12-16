export type LaunchPlayerProps = {
  variant: 'first' | 'returning';
  finished: () => void;
  failed: () => void;
  ready: () => void;
};
