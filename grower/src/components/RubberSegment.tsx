import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

export type RubberSegmentItem =
  | string
  | {
      value: string;
      label?: string;
      render?: (active: boolean) => ReactNode;
      testID?: string;
      ariaLabel?: string;
    };

export interface RubberSegmentProps {
  items: RubberSegmentItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, index: number) => void;
  trackColor?: string;
  thumbColor?: string;
  thumbBorderColor?: string;
  textColor?: string;
  activeTextColor?: string;
  size?: 'sm' | 'md' | 'lg';
  radius?: number;
  inset?: number;
  equalSlots?: boolean;
  stretch?: number;
  squash?: number;
  speed?: number;
  glide?: number;
  draggable?: boolean;
  indicatorTestID?: string;
  className?: string;
}

function itemValue(item: RubberSegmentItem): string {
  return typeof item === 'string' ? item : item.value;
}

const sizeHeights = { sm: 44, md: 56, lg: 64 } as const;

export function RubberSegment({
  items,
  value,
  defaultValue,
  onChange,
  trackColor = '#1c1c1e',
  thumbColor = '#fafafa',
  thumbBorderColor,
  textColor = '#fafafa',
  activeTextColor = '#18181b',
  size = 'md',
  radius = 13,
  inset = 4,
  equalSlots = true,
  stretch = 100,
  squash = 3,
  speed = 1,
  glide = 75,
  draggable = true,
  indicatorTestID,
  className = '',
}: RubberSegmentProps) {
  const [internal, setInternal] = useState(defaultValue ?? (items[0] ? itemValue(items[0]) : ''));
  const currentValue = value !== undefined ? value : internal;
  const activeIndex = Math.max(0, items.findIndex(item => itemValue(item) === currentValue));
  const count = Math.max(1, items.length);

  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number>(0);
  const edgeRef = useRef({ left: activeIndex, right: activeIndex + 1, scaleY: 1, initialized: false });
  const dragRef = useRef<{ active: boolean; startX: number; startLeft: number; moved: boolean; hoverIndex: number }>({
    active: false,
    startX: 0,
    startLeft: activeIndex,
    moved: false,
    hoverIndex: activeIndex,
  });

  const paintThumb = useCallback((leftIdx: number, rightIdx: number, sy: number) => {
    const el = thumbRef.current;
    const track = trackRef.current;
    if (!el || !track) return;
    const slotW = track.clientWidth / count;
    const x = leftIdx * slotW + 1;
    const w = Math.max(12, (rightIdx - leftIdx) * slotW - 2);
    el.style.width = `${w}px`;
    el.style.transform = `translate3d(${x}px, 0, 0) scaleY(${sy.toFixed(4)})`;
    el.style.opacity = '1';
  }, [count]);

  const animateTo = useCallback((targetIdx: number, instant = false) => {
    cancelAnimationFrame(animRef.current);
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const targetL = targetIdx;
    const targetR = targetIdx + 1;

    if (instant || reduced || !edgeRef.current.initialized) {
      edgeRef.current = { left: targetL, right: targetR, scaleY: 1, initialized: true };
      paintThumb(targetL, targetR, 1);
      return;
    }

    const fromL = edgeRef.current.left;
    const fromR = edgeRef.current.right;
    const movingRight = targetL > fromL;
    const sp = Math.max(0.35, Math.min(3, speed));
    const st = Math.max(0, Math.min(1.5, stretch / 100));
    const gl = Math.max(0, Math.min(1, glide / 100));

    const leadMs = Math.max(95, (140 + gl * 95) / sp);
    const trailMs = Math.max(150, leadMs + (70 + st * 150) / sp);
    const totalMs = Math.max(trailMs, leadMs + 120);
    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3.2);
    const easeTrail = (t: number) => 1 - Math.pow(1 - t, 2.3);
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const pLead = Math.min(1, elapsed / leadMs);
      const pTrail = Math.min(1, elapsed / trailMs);
      const l = movingRight
        ? fromL + (targetL - fromL) * easeTrail(pTrail)
        : fromL + (targetL - fromL) * easeOut(pLead);
      const r = movingRight
        ? fromR + (targetR - fromR) * easeOut(pLead)
        : fromR + (targetR - fromR) * easeTrail(pTrail);
      const dipAmt = squash > 0 ? Math.sin(Math.min(1, elapsed / totalMs) * Math.PI) * squash * 0.012 : 0;
      const sy = Math.max(0.9, 1 - dipAmt);
      edgeRef.current = { left: l, right: r, scaleY: sy, initialized: true };
      paintThumb(l, r, sy);
      if (elapsed < totalMs) {
        animRef.current = requestAnimationFrame(tick);
      } else {
        edgeRef.current = { left: targetL, right: targetR, scaleY: 1, initialized: true };
        paintThumb(targetL, targetR, 1);
      }
    };
    animRef.current = requestAnimationFrame(tick);
  }, [glide, paintThumb, speed, squash, stretch]);

  useEffect(() => {
    animateTo(activeIndex, !edgeRef.current.initialized);
    return () => cancelAnimationFrame(animRef.current);
  }, [activeIndex, animateTo]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => paintThumb(edgeRef.current.left, edgeRef.current.right, edgeRef.current.scaleY));
    ro.observe(el);
    return () => ro.disconnect();
  }, [paintThumb]);

  const selectIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(count - 1, idx));
    const item = items[clamped];
    if (!item) return;
    const v = itemValue(item);
    if (value === undefined) setInternal(v);
    animateTo(clamped, false);
    if (v !== currentValue) onChange?.(v, clamped);
  };

  const innerRadius = Math.max(4, radius - inset);
  const outerH = sizeHeights[size];

  return (
    <div
      className={`w-full border border-surface-container-high shadow-[0_4px_14px_rgba(20,43,34,0.10)] ${className}`}
      style={{ backgroundColor: trackColor, borderRadius: radius, padding: inset }}
    >
      <div
        ref={trackRef}
        className="relative flex items-stretch w-full select-none"
        style={{ touchAction: draggable ? 'pan-y' : 'auto' }}
        onPointerDown={(e) => {
          if (!draggable || !trackRef.current) return;
          cancelAnimationFrame(animRef.current);
          dragRef.current = {
            active: true,
            startX: e.clientX,
            startLeft: edgeRef.current.left,
            moved: false,
            hoverIndex: activeIndex,
          };
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          const track = trackRef.current;
          if (!d.active || !track) return;
          const dx = e.clientX - d.startX;
          if (!d.moved && Math.abs(dx) < 6) return;
          d.moved = true;
          const slotW = track.clientWidth / count;
          let rawL = d.startLeft + dx / Math.max(1, slotW);
          if (rawL < 0) rawL *= 0.22;
          if (rawL > count - 1) rawL = count - 1 + (rawL - (count - 1)) * 0.22;
          edgeRef.current = { left: rawL, right: rawL + 1, scaleY: 1, initialized: true };
          paintThumb(rawL, rawL + 1, 1);
          d.hoverIndex = Math.max(0, Math.min(count - 1, Math.round(rawL)));
        }}
        onPointerUp={() => {
          const d = dragRef.current;
          if (!d.active) return;
          d.active = false;
          if (d.moved) selectIndex(d.hoverIndex);
        }}
        onPointerCancel={() => {
          const d = dragRef.current;
          if (!d.active) return;
          d.active = false;
          animateTo(activeIndex, false);
        }}
      >
        <div
          ref={thumbRef}
          aria-hidden="true"
          data-testid={indicatorTestID}
          className="pointer-events-none absolute top-0 bottom-0 left-0 opacity-0 will-change-transform"
          style={{
            backgroundColor: thumbColor,
            borderRadius: innerRadius,
            border: thumbBorderColor ? `1px solid ${thumbBorderColor}` : undefined,
          }}
        />
        {items.map((item, idx) => {
          const val = itemValue(item);
          const isActive = idx === activeIndex;
          const isObj = typeof item !== 'string';
          return (
            <button
              key={val}
              type="button"
              data-testid={isObj ? item.testID : undefined}
              aria-current={isActive ? 'page' : undefined}
              aria-label={isObj ? item.ariaLabel : item}
              onClick={() => selectIndex(idx)}
              className={`relative z-10 flex flex-col items-center justify-center py-1.5 px-1.5 transition-colors duration-200 active:scale-[0.96] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${equalSlots ? 'flex-1 min-w-0' : ''}`}
              style={{
                borderRadius: innerRadius,
                minHeight: outerH - 2,
                color: isActive ? activeTextColor : textColor,
              }}
            >
              {isObj && item.render ? (
                item.render(isActive)
              ) : (
                <span className="text-[12px] font-bold leading-tight whitespace-nowrap text-center">
                  {isObj ? item.label ?? item.value : item}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default RubberSegment;
