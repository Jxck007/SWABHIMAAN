import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createGiftScene } from './giftScene';
import { createOpening, OPEN_END, TIMES } from './opening';
import { createEntrance, ENTRANCE_SECONDS, sampleIdleHint } from './entrance';
import { REWARD_PLAYBACK_RATE } from '../reward-motion';

export interface GiftBoxHandle {
  open: () => void;
  reset: () => void;
}

export interface GiftBoxProps {
  children?: ReactNode;
  theme?: 'dark' | 'light';
  size?: number;
  grow?: number;
  boxColor?: string;
  ribbonColor?: string;
  openOnClick?: boolean;
  label?: string;
  neutralCard?: boolean;
  cardUI?: boolean;
  onReady?: () => void;
  onOpen?: () => void;
  onReveal?: () => void;
  className?: string;
  reduced?: boolean;
  fallback?: ReactNode;
  cardFace?: string;
}

const DISTANCE = 6.6;
const rise = (k: number) => {
  const v = Math.min(1, Math.max(0, k));
  const base = v * v * v * (v * (v * 6 - 15) + 10);
  const settle = v > 0.62 ? 0.045 * Math.sin(Math.PI * Math.min(1, (v - 0.62) / 0.38)) : 0;
  return base + settle;
};

const smooth = (k: number) => {
  const v = Math.min(1, Math.max(0, k));
  return v * v * (3 - 2 * v);
};

const GiftBox = forwardRef<GiftBoxHandle, GiftBoxProps>(
  (
    {
      children,
      theme = 'dark',
      size = 360,
      grow = 1.2,
      boxColor = '#c8102e',
      ribbonColor = '#f5c518',
      openOnClick = true,
      label = 'Open the gift',
      neutralCard = false,
      cardUI = false,
      onReady,
      onOpen,
      onReveal,
      className = '',
      reduced = false, fallback, cardFace
    },
    ref
  ) => {
    const hostRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const engine = useRef<{ open: () => void; reset: () => void } | null>(null);
    const callbacks = useRef({ onReady, onOpen, onReveal, size, grow });
    callbacks.current = { onReady, onOpen, onReveal, size, grow };
    const [staticSealed, setStaticSealed] = useState(false);
    const [phase, setPhase] = useState<'preparing' | 'entering' | 'idle' | 'opening' | 'open'>('preparing');

    useImperativeHandle(ref, () => ({
      open: () => engine.current?.open(),
      reset: () => engine.current?.reset()
    }));

    useEffect(() => {
      const host = hostRef.current;
      const content = contentRef.current;
      if (!host || !content) return undefined;
      const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
      let reduce = reduced || motionPreference.matches;
      let disposed = false;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      let gift: any = null;
      let ownedGift: ReturnType<typeof createGiftScene> | null = null;
      let opening: ReturnType<typeof createOpening> | null = null;
      let entrance: ReturnType<typeof createEntrance> | null = null;
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:absolute;inset:0;z-index:1;display:block;height:100%;width:100%;pointer-events:none';
      canvas.dataset.testid = 'reward-gift-3d';
      canvas.setAttribute('aria-hidden', 'true');
      host.appendChild(canvas);
      try {
        if (!reduce) {
        gift = ownedGift = createGiftScene({ theme, pixelRatio, distance: DISTANCE, boxColor, ribbonColor });
        gift.attach(canvas);
        opening = createOpening(gift,{neutralCard,cardFace});
        entrance = createEntrance(gift);
        canvas.style.opacity = '0';
        }
      } catch {
        gift = null;
      }

      let width = 1;
      let height = 1;
      let raf = 0;
      let last = 0;
      let idleTime = 0;
      let hintLift = 0;
      let openTime = -1;
      let visible = true;
      let entered = 0;
      let state: 'preparing' | 'entering' | 'idle' | 'opening' | 'open' = 'preparing';
      function change(next: typeof state) {
        state = next;
        if (!disposed) setPhase(next);
      }

      const fromFrame = () => {
        const s = Math.min(callbacks.current.size, width * 0.9, height * 0.9);
        return { x: width / 2 - s / 2, y: height / 2 - s / 2, size: s };
      };

      const layout = () => {
        const rect = host.getBoundingClientRect();
        width = Math.max(1, rect.width);
        height = Math.max(1, rect.height);
        if (!gift) return;
        gift.getRenderer().setSize(width, height, false);
        if (state === 'opening' || state === 'open') {
          opening?.reframe(width,height,fromFrame());
          if (state === 'open' && neutralCard && !reduce) {
            opening?.render(OPEN_END);
            if (cardUI) placeCardUI();
          }
        } else opening?.start({
            width,
            height,
            time: idleTime,
            from: fromFrame(),
            to: fromFrame(),
            center: [width / 2, height / 2],
            tiles: []
          });
      };

      const toFrame = () => {
        const from = fromFrame();
        const s = Math.min(from.size * Math.max(1, callbacks.current.grow), width, height);
        return { x: from.x + from.size / 2 - s / 2, y: from.y + from.size / 2 - s / 2, size: s };
      };

      const origin = () => {
        const frame = toFrame();
        return `${(frame.x + frame.size / 2).toFixed(1)}px ${(frame.y + frame.size * 0.46).toFixed(1)}px`;
      };

      const show = (t: number) => {
        if (neutralCard) return;
        const k = (t - TIMES.pop - 0.12) / 0.85;
        const scale = 0.08 + 0.92 * rise(k);
        const fade = smooth(k / 0.3);
        content.style.transformOrigin = origin();
        content.style.opacity = fade.toFixed(3);
        content.style.transform = `scale(${scale.toFixed(4)})`;
        canvas.style.opacity = (1 - smooth((t - TIMES.pop - 0.75) / 0.3)).toFixed(3);
      };

      const placeCardUI = () => {
        const bounds = opening?.projectedCardBounds(width,height);
        if (!bounds || reduce || !gift) {
          for (const key of ['left','top','width','height']) host.style.removeProperty('--voucher-'+key);
          host.style.removeProperty('--voucher-translate');
          return;
        }
        host.style.setProperty('--voucher-translate','0 0');
        for (const [key,value] of Object.entries(bounds)) {
          host.style.setProperty('--voucher-'+key,value.toFixed(2)+'px');
        }
      };

      const finish = () => {
        change('open');
        const meshVisible = neutralCard && gift && opening && !reduce;
        if (cardUI) placeCardUI();
        content.style.opacity = meshVisible && !cardUI ? '0' : '1';
        content.style.transform = '';
        canvas.style.opacity = meshVisible && !cardUI ? '1' : '0';
        callbacks.current.onReveal?.();
      };

      function ready() {
        entrance?.reset();
        setStaticSealed(reduce || !gift);
        idleTime = 0;
        hintLift = 0;
        host?.setAttribute('data-gift-hint', 'waiting');
        change('idle');
        canvas.style.opacity = gift && !reduce ? '1' : '0';
        if (gift && !reduce) opening?.renderIdle(0);
        callbacks.current.onReady?.();
      }

      const loop = (now: number) => {
        raf = 0;
        if (disposed || !visible || document.hidden || !gift || !opening) return;
        const elapsed = last ? Math.max(0,(now - last)/1000) : 0;
        last = now;
        if (state === 'entering') {
          entered = Math.min(ENTRANCE_SECONDS, entered + Math.min(0.050, elapsed) * REWARD_PLAYBACK_RATE);
          if (entered >= ENTRANCE_SECONDS) ready();
          else {
            entrance?.render(entered, fromFrame(), {width,height});
            canvas.style.opacity = '1';
          }
          if (!reduce) raf = requestAnimationFrame(loop);
          return;
        }
        if (state === 'idle') {
          if (reduce) return;
          idleTime += Math.min(0.06, elapsed) * REWARD_PLAYBACK_RATE;
          hintLift = sampleIdleHint(idleTime);
          if (hintLift > 0 && host.dataset.giftHint !== 'hopping') host.dataset.giftHint = 'hopping';
          if (hintLift === 0 && host.dataset.giftHint === 'hopping') host.dataset.giftHint = 'done';
          opening.renderIdle(idleTime,hintLift);
          raf = requestAnimationFrame(loop);
          return;
        }
        if (state === 'opening') {
          // Preserve the original ribbon/lid timeline; the post-tap camera is stationary.
          openTime += Math.min(0.034, elapsed) * REWARD_PLAYBACK_RATE;
          const t = Math.min(openTime, OPEN_END + 0.1);
          opening.render(Math.min(t, OPEN_END));
          show(t);
          if (t >= OPEN_END + 0.1) { finish(); return; }
          raf = requestAnimationFrame(loop);
        }
      };

      const start = () => {
        if (!disposed && !raf && visible && !document.hidden && gift &&
          (state === 'entering' || state === 'opening' || (state === 'idle' && !reduce))) {
          last = 0;
          raf = requestAnimationFrame(loop);
        }
      };
      const pause = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
      const open = () => {
        if (disposed || state !== 'idle') return;
        callbacks.current.onOpen?.();
        if (!gift || !opening || reduce) { finish(); return; }
        const from = fromFrame();
        const to = toFrame();
        opening.start({width,height,time:idleTime,from,to,heading:gift.root.rotation.y,fromLift:hintLift,center:[to.x+to.size/2,to.y+to.size/2],tiles:[]});
        host.dataset.giftHint = 'cancelled';
        change('opening');
        openTime = 0;
        start();
      };

      const reset = () => {
        if (disposed || state === 'opening') return;
        content.style.opacity = '0';
        content.style.transform = '';
        entrance?.reset();
        opening?.reset();
        ready();
        layout();
        opening?.renderIdle(0);
        start();
      };
      const onVisibility = () => { if (document.hidden) pause(); else start(); };
      const onMotionChange = (event: MediaQueryListEvent) => {
        reduce = reduced || event.matches;
        if (!reduce) {
          if (state === 'idle' && gift) {setStaticSealed(false);canvas.style.opacity='1';}
          start(); return;
        }
        pause();
        if (state === 'opening') finish();
        else if (state === 'open' && neutralCard) {canvas.style.opacity='0';content.style.opacity='1';}
        else if (state === 'entering' || state === 'idle') ready();
      };
      const onContextLoss = () => {
        pause();
        gift = null;
        canvas.style.opacity = '0';
        if (state === 'opening') finish();
        else if (state === 'open') { placeCardUI(); content.style.opacity = '1'; }
        else ready();
      };

      engine.current = { open, reset };
      change('preparing');
      content.style.opacity = '0';
      const observer = new ResizeObserver(() => {
        if (disposed) return;
        layout();
        if (state === 'idle' && gift) opening?.renderIdle(idleTime,hintLift);
      });
      observer.observe(host);
      const io = new IntersectionObserver(entries => {
        visible = entries.some(entry => entry.isIntersecting);
        if (visible) start(); else pause();
      });
      io.observe(host);
      document.addEventListener('visibilitychange',onVisibility);
      motionPreference.addEventListener('change',onMotionChange);
      canvas.addEventListener('webglcontextlost',onContextLoss);
      layout();
      if (gift && opening) {
        opening.warm().catch(() => {}).then(() => {
          if (disposed || state !== 'preparing') return;
          if (reduce || !gift) { ready(); return; }
          change('entering');
          start();
        });
      } else ready();

      return () => {
        disposed = true;
        pause();
        document.removeEventListener('visibilitychange',onVisibility);
        motionPreference.removeEventListener('change',onMotionChange);
        canvas.removeEventListener('webglcontextlost',onContextLoss);
        observer.disconnect();
        io.disconnect();
        engine.current = null;
        if (ownedGift) {
          opening?.dispose();
          ownedGift.scene.traverse((object: any) => {
            object.geometry?.dispose();
            const materials = Array.isArray(object.material)
              ? object.material
              : object.material
                ? [object.material]
                : [];
            materials.forEach((material: any) => {
              Object.values(material).forEach((value: any) => value?.isTexture && value.dispose());
              material.dispose();
            });
          });
          ownedGift.scene.environment?.dispose();
          const renderer = ownedGift.getRenderer();
          renderer?.dispose();
          renderer?.forceContextLoss();
        }
        canvas.remove();
      };
    }, [theme, boxColor, ribbonColor, neutralCard, cardUI, reduced, cardFace]);

    return (
      <div ref={hostRef} data-gift-state={phase} className={className}
        style={{ position:'absolute',inset:0,pointerEvents:'none' }}>
        {staticSealed && phase === 'idle' && fallback}
        <div ref={contentRef} style={{position:'absolute',inset:0,zIndex:2,opacity:0,pointerEvents:'none'}}
          aria-hidden={phase !== 'open'} inert={phase !== 'open' ? true : undefined}>
          {children}
        </div>
        {phase === 'idle' && openOnClick && <button data-testid="reward-box-touch"
          type="button" aria-label={label}
          style={{position:'absolute',top:'50%',left:'50%',translate:'-50% -50%',zIndex:3,pointerEvents:'auto',
            border:0, background:'transparent',borderRadius:'28%',cursor:'pointer',
            width:`min(${Math.max(44,size * .63)}px,85%)`,height:`min(${Math.max(44,size * .63)}px,85%)`}}
          onClick={() => engine.current?.open()} />}
      </div>
    );
  }
);

GiftBox.displayName = 'GiftBox';

export default GiftBox;
