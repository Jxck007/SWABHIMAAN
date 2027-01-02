import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createGiftScene } from './giftScene';
import { GIFT_BOX_COLOR, GIFT_RIBBON_COLOR } from './gift-colors';
import { createOpening, OPEN_END, TIMES } from './opening';
import { CARD_REVEAL, sampleRevealCard } from './revealCard';
import { createEntrance, ENTRANCE_SECONDS, HINT_WAIT, HINT_SECONDS, sampleIdleHint } from './entrance';
import { REWARD_PLAYBACK_RATE, REWARD_SHADER_BUDGET_MS, rewardDuration, rewardCardFrame } from '../reward-motion';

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
  actionText?: string;
  actionFont?: string;
  posterOnly?: boolean;
  neutralCard?: boolean;
  cardUI?: boolean;
  onReady?: () => void;
  onOpen?: () => void;
  onReveal?: () => void;
  className?: string;
  reduced?: boolean;
  fallback?: ReactNode;
  /** Device-light sprite baked from the same procedural geometry/timeline. */
  fallbackSprite?: string;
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
      boxColor = GIFT_BOX_COLOR,
      ribbonColor = GIFT_RIBBON_COLOR,
      openOnClick = true,
      label = 'Open the gift',
      actionText, actionFont, posterOnly=false,
      neutralCard = false,
      cardUI = false,
      onReady,
      onOpen,
      onReveal,
      className = '',
      reduced = false, fallback, fallbackSprite, cardFace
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
      // Cap offscreen drawing-buffer work without altering the approved geometry.
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      let initializeTimer: ReturnType<typeof setTimeout> | undefined;
      let warmDeadline: ReturnType<typeof setTimeout> | undefined;
      let cardHandoff: Animation | null = null;
      let gift: any = null;
      let ownedGift: ReturnType<typeof createGiftScene> | null = null;
      let opening: ReturnType<typeof createOpening> | null = null;
      let entrance: ReturnType<typeof createEntrance> | null = null;
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:absolute;inset:0;z-index:1;display:block;height:100%;width:100%;pointer-events:none;opacity:0';
      canvas.dataset.testid = 'reward-gift-3d';
      canvas.setAttribute('aria-hidden', 'true');
      // Do not allocate a drawing buffer when reduced motion is requested,
      // a performance caveat is reported, or a software GPU is the only GPU.
      // Use the exact approved poster, never a generic facsimile.
      host.dataset.giftMode='preparing';
      let context: WebGL2RenderingContext|null=null;
      const pickContext=()=>{
        try{
          const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,
            preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:true,powerPreference:'low-power'});
          if(!gl)return null;
          const debug=gl.getExtension('WEBGL_debug_renderer_info');
          const renderer=debug?String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)):'';
          if(/swiftshader|llvmpipe|software rasterizer|softpipe/i.test(renderer)){
            gl.getExtension('WEBGL_lose_context')?.loseContext();return null;
          }
          return gl;
        }catch{return null;}
      };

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
      let lastSlowFrames=0;
      let releaseTimer: ReturnType<typeof setTimeout>|undefined;
      let posterTimer: ReturnType<typeof setTimeout>|undefined;
      let posterTransition: Animation|null=null;
      let posterRaf=0;
      let spriteReady=false;
      const posterImage = fallbackSprite ? new Image() : null;
      if(posterImage){
        posterImage.onload=()=>{
          if(disposed)return;
          spriteReady=true;
          host.dataset.giftFallback='sprite';
          // If the low-power entrance is already painted, use frame zero of
          // the exact renderer. Never redraw the scene in software.
          const sprite=host.querySelector<HTMLElement>('[data-gift-sprite]');
          if(sprite){sprite.style.visibility='visible';}
          const still=host.querySelector<HTMLElement>('[data-gift-still]');
          if(still){still.style.visibility='hidden';}
        };
        posterImage.src=fallbackSprite!;
        if(posterImage.complete&&posterImage.naturalWidth>0)spriteReady=true;
      }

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
        if (!gift) {if(state==='open'&&cardUI)placeCardUI();return;}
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

      // Sprite fallback: the box is pre-rendered without a voucher, so the real one follows the same
      // timeline over it and is cut off at the front rim until it has cleared the box.
      const emerge = (seconds: number) => {
        const p = sampleRevealCard(seconds);
        const target = rewardCardFrame(width,height);
        const tx=target.left+target.width/2, ty=target.top+target.height/2;
        const boxTop=height/2-size/2, rim=boxTop+size*0.45, above=boxTop+size*0.2;
        const cy = seconds<CARD_REVEAL.clear
          ? rim+size*0.08+(above-rim-size*0.08)*(p.y+0.25)/1.2
          : ty+(above-ty)*Math.min(1,Math.max(0,(p.y-0.39)/0.56));
        // 2.08 is the voucher's final size on the shared timeline (revealCard.ts).
        const scale=p.scale/2.08;
        content.style.transformOrigin=`${tx}px ${ty}px`;
        content.style.transform=`translate(${(width/2-tx).toFixed(1)}px,${(cy-ty).toFixed(1)}px) scale(${scale.toFixed(4)})`;
        content.style.clipPath=seconds<CARD_REVEAL.clear
          ? `inset(0 0 ${Math.max(0,height-(ty+(rim-cy)/scale)).toFixed(1)}px 0)` : 'none';
        // Until more than a sliver shows above the rim, draw nothing.
        const sliver=seconds<CARD_REVEAL.clear&&cy-target.height*scale/2>rim-6;
        content.style.opacity=seconds>=CARD_REVEAL.lift&&!sliver?'1':'0';
      };

      const placeCardUI = (animate=false) => {
        cardHandoff?.cancel();
        cardHandoff=null;
        const candidate = gift && !reduce ? opening?.projectedCardBounds(width,height) : null;
        const bounds=candidate&&candidate.width>0&&candidate.height>0?candidate:null;
        // Keep the readable full-size handoff consistent between real 3D,
        // poster and reduced-motion paths; use the same envelope after resize.
        const cx=bounds?bounds.left+bounds.width/2:width/2;
        const cy=bounds?bounds.top+bounds.height/2:height/2;
        const target=rewardCardFrame(width,height,cy);
        host.style.setProperty('--voucher-translate','0 0');
        for (const [key,value] of Object.entries(target)) {
          host.style.setProperty('--voucher-'+key,value.toFixed(2)+'px');
        }
        if(animate&&bounds&&typeof content.animate==='function'){
          const tx=target.left+target.width/2,ty=target.top+target.height/2;
          content.style.transformOrigin=`${tx}px ${ty}px`;
          cardHandoff=content.animate([
            {transform:`translate(${cx-tx}px,${cy-ty}px) scale(${bounds.width/target.width},${bounds.height/target.height})`},
            {transform:'none'},
          ],{duration:rewardDuration(240),easing:'cubic-bezier(.23,1,.32,1)'});
        }
      };

      const releaseRenderer=()=>{
        // Once the card takes over, don't retain expensive shadow buffers,
        // textures, PMREM and WebGL context while the user reads the voucher.
        canvas.removeEventListener('webglcontextlost',onContextLoss);
        opening?.dispose();opening=null;entrance=null;gift=null;
        if(ownedGift){
          ownedGift.scene.traverse((object:any)=>{
            object.geometry?.dispose();
            const materials=Array.isArray(object.material)?object.material:object.material?[object.material]:[];
            materials.forEach((material:any)=>{Object.values(material).forEach((value:any)=>value?.isTexture&&value.dispose());material.dispose();});
          });
          ownedGift.disposeEnvironment();
          const renderer=ownedGift.getRenderer();
          renderer?.dispose();renderer?.forceContextLoss();
          if(!renderer)context?.getExtension('WEBGL_lose_context')?.loseContext();
          ownedGift=null;
        }else if(context){context.getExtension('WEBGL_lose_context')?.loseContext();}
        context=null;canvas.remove();
      };
      const finish = () => {
        if(disposed||state==='open')return;
        clearTimeout(posterTimer);cancelAnimationFrame(posterRaf);
        change('open');
        const meshVisible = neutralCard && gift && opening && !reduce;
        content.style.clipPath='none';
        content.style.transform='';
        if (cardUI) placeCardUI(true);
        content.style.opacity = meshVisible && !cardUI ? '0' : '1';
        content.style.transform = '';
        canvas.style.opacity = meshVisible && !cardUI ? '1' : '0';
        if(!meshVisible&&!reduce&&typeof content.animate==='function'){
          cardHandoff=content.animate([{opacity:0,transform:'translateY(18px) scale(.84)'},{opacity:1,transform:'none'}],
            {duration:rewardDuration(240),easing:'cubic-bezier(.23,1,.32,1)'});
        }
        callbacks.current.onReveal?.();
        if(cardUI&&ownedGift)releaseTimer=setTimeout(releaseRenderer,rewardDuration(240)+32);
      };

      function ready() {
        if(disposed||state==='open')return;
        host?.setAttribute('data-gift-mode',reduce?'reduced':gift?'3d':'poster');
        entrance?.reset();
        setStaticSealed(reduce || !gift);
        idleTime = 0;
        hintLift = 0;
        host?.setAttribute('data-gift-hint', 'waiting');
        change('idle');
        canvas.style.opacity = gift && !reduce ? '1' : '0';
        if (gift && !reduce) opening?.renderIdle(0);
        callbacks.current.onReady?.();
        // A short one-off arrival on low-power devices preserves feedback
        // without allocating a WebGL drawing buffer or sustaining an idle loop.
        if(!gift&&!reduce)requestAnimationFrame(()=>{
          if(disposed||state!=='idle')return;
          const poster=host?.querySelector<HTMLElement>('[data-gift-poster]');
          const sprite=host?.querySelector<HTMLElement>('[data-gift-sprite]');
          const still=host?.querySelector<HTMLElement>('[data-gift-still]');
          if(spriteReady&&sprite){sprite.style.visibility='visible';if(still)still.style.visibility='hidden';}
          if(poster?.animate)posterTransition=poster.animate([
            {opacity:0,transform:'scale(.72) translateY(18px) rotate(-5deg)'},
            {opacity:1,transform:'scale(1.035) translateY(-5px) rotate(1deg)',offset:.76},
            {opacity:1,transform:'none'},
          ],{duration:rewardDuration(500),easing:'cubic-bezier(.19,1,.22,1)'});
        });
      }

      const loop = (now: number) => {
        raf = 0;
        if (disposed || !visible || document.hidden || !gift || !opening) return;
        const elapsed = last ? Math.max(0,(now - last)/1000) : 0;
        last = now;
        lastSlowFrames=elapsed>.32?lastSlowFrames+1:0;
        if(elapsed>1.2||lastSlowFrames>=3){
          // Consistently slow frames are not premium motion. Settle with
          // the approved artwork rather than stretching the timeline.
          const wasOpening=state==='opening';
          gift=null;releaseRenderer();
          host.dataset.giftMode='poster';
          if(wasOpening)finish();else ready();
          return;
        }
        if (state === 'entering') {
          entered = Math.min(ENTRANCE_SECONDS, entered + elapsed * REWARD_PLAYBACK_RATE);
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
          idleTime += elapsed * REWARD_PLAYBACK_RATE;
          hintLift = sampleIdleHint(idleTime);
          if (hintLift > 0 && host.dataset.giftHint !== 'hopping') host.dataset.giftHint = 'hopping';
          if (hintLift === 0 && host.dataset.giftHint === 'hopping') host.dataset.giftHint = 'done';
          opening.renderIdle(idleTime,hintLift);
          // The one-time anticipation cue has ended: stop GPU work while waiting.
          if (idleTime < HINT_WAIT + HINT_SECONDS) raf = requestAnimationFrame(loop);
          else host.dataset.giftHint = 'done';
          return;
        }
        if (state === 'opening') {
          // Preserve the ribbon/lid timeline but keep wall-clock progress on
          // low-frame-rate devices. Hidden tabs pause and reset the clock.
          openTime += elapsed * REWARD_PLAYBACK_RATE;
          const t = Math.min(openTime, OPEN_END + 0.1);
          opening.render(Math.min(t, OPEN_END));
          show(t);
          if (t >= OPEN_END + 0.1) { finish(); return; }
          raf = requestAnimationFrame(loop);
        }
      };

      const start = () => {
        if (!disposed && !raf && visible && !document.hidden && gift &&
          (state === 'entering' || state === 'opening' || (state === 'idle' && !reduce && idleTime < HINT_WAIT + HINT_SECONDS))) {
          last = 0;
          raf = requestAnimationFrame(loop);
        }
      };
      const pause = () => { cancelAnimationFrame(raf); raf = 0; last = 0; lastSlowFrames=0; };
      const open = () => {
        if (disposed || state !== 'idle') return;
        callbacks.current.onOpen?.();
        if (!gift || !opening || reduce) {
          if(reduce){finish();return;}
          change('opening');
          const poster=host.querySelector<HTMLElement>('[data-gift-poster]');
          const sprite=host.querySelector<HTMLElement>('[data-gift-sprite]');
          const still=host.querySelector<HTMLElement>('[data-gift-still]');
          posterTransition?.cancel();
          if(spriteReady&&sprite){
            // The 48 bounded frames are baked from the owner-supplied scene;
            // 8 columns, 6 rows, no runtime 3D allocations in this path.
            const duration=rewardDuration(OPEN_END*1000);
            const started=performance.now();
            sprite.style.visibility='visible';
            if(neutralCard&&cardUI) placeCardUI();
            if(still)still.style.visibility='hidden';
            host.dataset.giftFallback='sprite';
            const paint=(now:number)=>{
              if(disposed||reduce||state!=='opening')return;
              const p=Math.min(1,Math.max(0,(now-started)/duration));
              const f=Math.min(47,Math.floor(p*48));
              sprite.style.backgroundPosition=`${(f%8)*100/7}% ${Math.floor(f/8)*100/5}%`;
              host.dataset.giftFrame=String(f);
              if(neutralCard&&cardUI) emerge(p*OPEN_END-TIMES.pop);
              if(p<1)posterRaf=requestAnimationFrame(paint);else finish();
            };
            paint(started);
            posterTimer=setTimeout(finish,duration+160);
          }else{
            host.dataset.giftFallback='still';
            if(poster?.animate)posterTransition=poster.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.96)'}],
              {duration:rewardDuration(180),easing:'ease-out',fill:'forwards'});
            posterTimer=setTimeout(finish,rewardDuration(180));
          }
          return;
        }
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
        posterTransition?.cancel();
        cancelAnimationFrame(posterRaf);
        clearTimeout(posterTimer);
        cardHandoff?.cancel();
        cardHandoff=null;
        if (state === 'opening') finish();
        else if (state === 'open' && neutralCard) {canvas.style.opacity='0';content.style.opacity='1';}
        else if (state === 'entering' || state === 'idle'||state==='preparing'){releaseRenderer();ready();}
      };
      const onContextLoss = () => {
        pause();
        gift = null;
        host.dataset.giftMode='poster';
        canvas.style.opacity = '0';
        if (state === 'opening') finish();
        else if (state === 'open') { placeCardUI(); content.style.opacity = '1'; }
        else ready();
        releaseRenderer();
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
      if(reduce||posterOnly){ready();}
      else {
        // Let the shell and Skip control paint before shader initialization.
        initializeTimer=setTimeout(()=>{
          if(disposed||reduce||state!=='preparing')return;
          const started=performance.now();
          context=pickContext();
          if(!context){ready();return;}
          try{
            host.dataset.giftMode='3d';
            host.appendChild(canvas);
            gift=ownedGift=createGiftScene({theme,pixelRatio,distance:DISTANCE,boxColor,ribbonColor});
            gift.attach(canvas,context);
            opening=createOpening(gift,{neutralCard,cardFace});
            entrance=createEntrance(gift);
            layout();
            const fallback=()=>{
              if(disposed||state!=='preparing')return;
              releaseRenderer();ready();
            };
            const remaining=REWARD_SHADER_BUDGET_MS-(performance.now()-started);
            if(remaining<=0){fallback();return;}
            warmDeadline=setTimeout(fallback,remaining);
            opening.warm().then(()=>{
              clearTimeout(warmDeadline);
              if(disposed||state!=='preparing')return;
              if(reduce||!gift){fallback();return;}
              change('entering');start();
            },fallback);
          }catch{releaseRenderer();ready();}
        },100);
      }

      return () => {
        disposed = true;
        clearTimeout(warmDeadline);clearTimeout(initializeTimer);clearTimeout(releaseTimer);clearTimeout(posterTimer);
        cardHandoff?.cancel();posterTransition?.cancel();
        cancelAnimationFrame(posterRaf);
        if(posterImage)posterImage.onload=null;
        pause();
        document.removeEventListener('visibilitychange',onVisibility);
        motionPreference.removeEventListener('change',onMotionChange);
        canvas.removeEventListener('webglcontextlost',onContextLoss);
        observer.disconnect();
        io.disconnect();
        engine.current = null;
        releaseRenderer();
      };
    }, [theme, boxColor, ribbonColor, neutralCard, cardUI, reduced, cardFace,posterOnly,fallbackSprite]);

    return (
      <div ref={hostRef} data-gift-state={phase} className={className}
        style={{ position:'absolute',inset:0,pointerEvents:'none' }}>
        {staticSealed && (phase === 'idle'||phase==='opening') && <div data-gift-poster style={{position:'absolute',inset:0,pointerEvents:'none'}}>
          <div data-gift-still style={{position:'absolute',inset:0}}>{fallback}</div>
          {fallbackSprite&&<div data-gift-sprite aria-hidden="true"
            style={{position:'absolute',top:'50%',left:'50%',width:size,height:size,translate:'-50% -50%',
              backgroundImage:`url("${fallbackSprite}")`,backgroundSize:'800% 600%',backgroundPosition:'0% 0%',
              backgroundRepeat:'no-repeat',visibility:'hidden'}}/>}
        </div>}
        <div ref={contentRef} style={{position:'absolute',inset:0,zIndex:2,opacity:0,pointerEvents:'none'}}
          aria-hidden={phase !== 'open'} inert={phase !== 'open' ? true : undefined}>
          {children}
        </div>
        {phase === 'idle' && openOnClick && <button data-testid="reward-box-touch"
          type="button" aria-label={label}
          style={{position:'absolute',top:'50%',left:'50%',translate:'-50% -50%',zIndex:3,pointerEvents:'auto',
            border:0, background:'transparent',borderRadius:14,cursor:'pointer',
            width:`min(${Math.max(48,size * .65)}px,85%)`,height:`min(${Math.max(48,size * .65)}px,85%)`}}
          onClick={() => engine.current?.open()}>
          {actionText && <span data-testid="reward-open-prompt" style={{position:'absolute',top:'100%',left:'50%',translate:'-50% 12px',
            width:'max-content',maxWidth:'min(256px, 84vw)',minHeight:48,boxSizing:'border-box',borderRadius:12,
            background:'#18543C',color:'#FFFFFF',fontFamily:actionFont||'inherit',fontSize:16,lineHeight:'24px',
            display:'flex',alignItems:'center',justifyContent:'center',padding:'10px 18px',textAlign:'center',boxShadow:'0 1px 0 #77867B'}}>
            {actionText}
          </span>}
        </button>}
      </div>
    );
  }
);

GiftBox.displayName = 'GiftBox';

export default GiftBox;
