import { useEffect, useRef, useState } from 'react';
import PaperConfetti, { type PaperConfettiHandle } from './PaperConfetti.web';
import { RewardPaperFallback } from './RewardPaperFallback';

const colors = ['#F2B544', '#B1443F', '#286844', '#81A75A', '#DEAE3E', '#A8562F'];

export function RewardPaper({ fire }: { fire: boolean }) {
  const left = useRef<HTMLSpanElement>(null), right = useRef<HTMLSpanElement>(null);
  const paper = useRef<PaperConfettiHandle>(null);
  const fired = useRef(false);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    if (!fire || fired.current || !left.current || !right.current) return;
    fired.current = true;
    if (!paper.current?.isReady()) { setFallback(true); return; }
    paper.current?.fireFrom(left.current, { angle: -40, spread: 36, power: 0.46, count: 30 });
    paper.current?.fireFrom(right.current, { angle: -140, spread: 36, power: 0.46, count: 30 });
  }, [fire]);
  if (fallback) return <RewardPaperFallback fire={fire} />;
  return <div aria-hidden data-testid="reward-paper-edges" data-fired={fire} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8 }}>
    <span ref={left} style={{ position: 'absolute', left: 0, top: '66%' }} />
    <span ref={right} style={{ position: 'absolute', right: 0, top: '66%' }} />
    <PaperConfetti ref={paper} colors={colors} shapes={['rect', 'strip', 'square']} finish="paper" gravity={1.12} flutter={0.78} size={0.82} shadow={0} intro={false} fireOnClick={false} />
  </div>;
}
