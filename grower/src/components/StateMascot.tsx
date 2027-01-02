import grower from '../../../mobile/assets/onboarding-fresh/mascot-grower.webp';
import cheer from '../../../mobile/assets/onboarding-fresh/mascot-confirmed.webp';

const poses = { grower, cheer } as const;
export type StatePose = keyof typeof poses;

/**
 * The web copy of the app's StateMascot (mobile/src/brand/StateMascot.tsx): small, one size,
 * only for empty and first-success moments, never in cards, sheets or forms. Decorative, so screen readers skip it.
 */
export function StateMascot({ pose, size = 88, className = '' }: { pose: StatePose; size?: number; className?: string }) {
  return <span aria-hidden="true" data-testid={`state-mascot-${pose}`}
    className={`relative inline-flex items-end justify-center shrink-0 pointer-events-none select-none inv-mascot-in ${className}`}
    style={{ width: size, height: size }}>
    <span className="absolute bottom-px h-[7px] rounded-full bg-on-surface opacity-[0.08]" style={{ width: size * 0.56 }} />
    <img src={poses[pose]} alt="" draggable={false} className="relative w-full h-full object-contain" />
  </span>;
}
