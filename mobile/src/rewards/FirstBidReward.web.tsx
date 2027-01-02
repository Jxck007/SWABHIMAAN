import { Asset } from 'expo-asset';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useMotionPreference } from '../ui/useReducedMotion';
import GiftBox from './engine/GiftBox';
import { giftArt, giftOpeningSprite, voucherArt } from './reward-art';
import { rewardCopy } from './reward-copy';
import { REWARD_OPEN_BUDGET_MS, REWARD_READY_BUDGET_MS, rewardCardFrame, rewardDuration } from './reward-motion';
import type { RewardProps } from './reward-props';
import { SkipAnimation } from './SkipAnimation';
import { CelebrationGlow, CelebrationHeadline, CelebrationStars } from './Celebration';

const srOnly = { position:'absolute',width:1,height:1,overflow:'hidden',clipPath:'inset(50%)' } as const;
// The action is plain cream text under the voucher; only its opacity answers a press.
const textAction = {minHeight:48,boxSizing:'border-box',fontSize:16,lineHeight:'24px',padding:'12px 16px',color:'#FFF9EA'} as const;
type Phase='entering'|'sealed'|'opening'|'revealed'|'stowing';
export function FirstBidReward({visible, ...props}: RewardProps) {
  return visible ? <RewardView {...props} /> : null;
}

function RewardView({locale, onDismiss, profileTarget, presentationOnly=false}: Omit<RewardProps,'visible'>) {
  const copy = rewardCopy[locale];
  const finishLabel = presentationOnly ? copy.close : copy.save;
  const { width, height } = useWindowDimensions();
  const reduced = useMotionPreference();
  const [phase,setPhase] = useState<Phase>('entering');
  const phaseRef = useRef<Phase>('entering');
  const [staticReveal,setStaticReveal] = useState(false);
  const [posterOnly,setPosterOnly] = useState(false);
  const interacted=useRef(false);
  const staticRef = useRef(false);
  const dialog = useRef<HTMLDivElement>(null);
  const ticket = useRef<HTMLButtonElement>(null);
  const finished = useRef(false);
  const animation = useRef<Animation|null>(null);
  const flightDeadline = useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  const giftSource = Asset.fromModule(giftArt).uri;
  const spriteSource = Asset.fromModule(giftOpeningSprite).uri;
  const ticketSource = Asset.fromModule(voucherArt[locale]).uri;
  const size = Math.min(340,width*.86,height*.59);
  const frame=rewardCardFrame(width,height);
  const move = useCallback((next:Phase)=>{
    phaseRef.current=next;
    setPhase(next);
  },[]);
  const finishDismiss = useCallback(()=>{
    if(finished.current)return;
    finished.current=true;
    clearTimeout(flightDeadline.current);
    dismissRef.current();
  },[]);
  const skip = useCallback(()=>{
    if(phaseRef.current==='revealed'||phaseRef.current==='stowing'||finished.current)return;
    staticRef.current=true;
    setStaticReveal(true);
    move('revealed');
  },[move]);
  // The voucher is already granted by the authorized journey. Never grant or
  // consume it here; reveal instantly when motion is skipped or unavailable.
  useEffect(()=>{
    if(reduced===true)skip();
    if(reduced===false&&(phase==='entering'||phase==='opening')){
      const fallback = window.setTimeout(()=>{
        if(phaseRef.current==='entering')setPosterOnly(true);
        else if(phaseRef.current==='opening')skip();
      },phase==='entering'?REWARD_READY_BUDGET_MS:REWARD_OPEN_BUDGET_MS);
      return ()=>window.clearTimeout(fallback);
    }
  },[reduced,phase,skip]);
  useEffect(()=>{
    if(phase==='stowing'&&reduced===true){animation.current?.cancel();finishDismiss();}
  },[phase,reduced,finishDismiss]);
  const dismiss = useCallback(() => {
    const previous=phaseRef.current;
    if(finished.current)return;
    interacted.current=true;
    if(previous==='stowing'){animation.current?.cancel();finishDismiss();return;}
    if(previous!=='revealed'){finishDismiss();return;}
    if(presentationOnly){finishDismiss();return;}
    const card = ticket.current;
    const target = profileTarget.current as unknown as HTMLElement | null;
    if (reduced !== false || !card || !target || !card.animate) {
      finishDismiss(); return;
    }
    const from = card.getBoundingClientRect(), to = target.getBoundingClientRect();
    if (!to.width || to.bottom < 0 || to.top > window.innerHeight || Math.abs(from.width-frame.width)>2) {
      finishDismiss(); return;
    }
    const dx = to.x+to.width/2-from.x-from.width/2;
    const dy = to.y+to.height/2-from.y-from.height/2;
    move('stowing');
    card.blur();
    animation.current = card.animate([
      {transform:'translate3d(0,0,0) scale(1)',opacity:1},
      {transform:`translate3d(${dx*.33}px,${dy*.48-26}px,0) rotate(-7deg) scale(.62)`,opacity:1,offset:.55},
      {transform:`translate3d(${dx}px,${dy}px,0) rotate(-11deg) scale(.09)`,opacity:0},
    ],{duration:rewardDuration(500),easing:'cubic-bezier(.3,0,.3,1)',fill:'forwards'});
    const active = animation.current;
    flightDeadline.current=setTimeout(finishDismiss,800);
    void active.finished.then(finishDismiss, () => {
      if(animation.current===active)finishDismiss();
    });
  },[profileTarget,reduced,move,finishDismiss,frame.width,presentationOnly]);
  useEffect(()=>()=>{
    const active=animation.current;
    animation.current=null;
    clearTimeout(flightDeadline.current);
    active?.cancel();
    // If navigation interrupts the decorative transfer, the user's explicit
    // Save still counts. No entitlement is issued or redeemed here.
    if(interacted.current&&!finished.current){finished.current=true;dismissRef.current();}
  },[]);
  useEffect(() => {
    const previous=document.activeElement as HTMLElement|null;
    const target=profileTarget.current as unknown as HTMLElement|null;
    return ()=>{
      if(presentationOnly&&previous?.isConnected)previous.focus({preventScroll:true});
      else if(target?.isConnected)target.focus({preventScroll:true});
      else if(previous?.isConnected)previous.focus({preventScroll:true});
    };
  },[profileTarget,presentationOnly]);
  useEffect(() => {
    if(phase==='stowing')return;
    const frame = requestAnimationFrame(() => {
      const id=phase==='revealed'?'reward-voucher-save':phase==='sealed'?'reward-box-touch':'reward-skip';
      dialog.current?.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)?.focus({preventScroll:true});
    });
    return () => cancelAnimationFrame(frame);
  },[phase]);
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {event.preventDefault(); dismiss();}
      if (event.key === 'Tab') {
        event.preventDefault();
        const controls=Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])')??[])
          .filter(control=>!control.closest('[inert]')&&control.getBoundingClientRect().width>0);
        if(!controls.length)return;
        const index=controls.indexOf(document.activeElement as HTMLButtonElement);
        const next=index<0?(event.shiftKey?controls.length-1:0):(index+(event.shiftKey?-1:1)+controls.length)%controls.length;
        controls[next].focus({preventScroll:true});
      }
    };
    window.addEventListener('keydown',keys);
    return ()=>window.removeEventListener('keydown',keys);
  },[dismiss]);
  const card=(
    <>
      <button ref={ticket} type="button" className="sw-reward-action" data-testid="reward-voucher-save"
        aria-describedby="reward-voucher-description" aria-label={finishLabel}
        onClick={dismiss} disabled={phase==='stowing'}
        style={{position:'absolute',left:`var(--voucher-left,${frame.left}px)`,top:`var(--voucher-top,${frame.top}px)`,
          width:`var(--voucher-width,${frame.width}px)`,height:`var(--voucher-height,${frame.height}px)`,aspectRatio:'1070 / 581',
          translate:'var(--voucher-translate,0 0)',background:'transparent',border:0,padding:0,
          cursor:'pointer',borderRadius:14,pointerEvents:phase==='revealed'?'auto':'none'}}>
        <img alt="" src={ticketSource} width={1070} height={581} draggable={false}
          style={{display:'block',width:'100%',height:'100%',objectFit:'fill'}} />
        {phase==='revealed' && !presentationOnly && <span data-testid="reward-save-prompt" className="sw-reward-save" style={{...textAction,position:'absolute',
          top:'100%',left:'50%',translate:'-50% 32px',width:'max-content',maxWidth:'min(276px, 84vw)',
          display:'flex',justifyContent:'center',alignItems:'center',fontFamily:copy.bodyFont}}>{finishLabel}</span>}
      </button>
      {phase==='revealed' && <div role="status" aria-live="polite" style={srOnly}>
        <span data-testid="reward-voucher-title">{presentationOnly?copy.previewTitle:locale==='en'?'1 free contact':copy.contact}</span>{' '}
        <span id="reward-voucher-description">{copy.terms}</span>
      </div>}
    </>
  );
  const gift=size*.65;
  const celebration={mood:phase==='revealed'?'won':phase==='opening'?'opening':'waiting',subject:phase==='revealed'?frame:{width:gift,height:gift},still:reduced!==false} as const;
  return <View style={styles.overlay} testID={presentationOnly?"reward-preview":"first-bid-reward"}>
    <BlurView testID="reward-backdrop-blur" intensity={38} tint="dark" style={StyleSheet.absoluteFill} />
    <View style={styles.veil} />
    {phase!=='entering'&&phase!=='stowing'&&<CelebrationGlow {...celebration}/>}
    <div ref={dialog} lang={locale} role="dialog" aria-modal="true" aria-label={presentationOnly?copy.previewTitle:copy.eyebrow}
      style={{position:'absolute',inset:0,zIndex:1}} onClick={e => { if (e.target===e.currentTarget && phase==='revealed') dismiss(); }}
      data-testid="reward-backdrop-dismiss">
      <style>{'.sw-reward-action:focus-visible,[data-testid="reward-box-touch"]:focus-visible,[data-testid="reward-skip"]:focus-visible,[data-testid="reward-close"]:focus-visible{outline:2px solid #f8df9c;outline-offset:5px}.sw-reward-action:active .sw-reward-save{opacity:.6}'}</style>
      {presentationOnly && phase==='revealed' && <div data-testid="reward-preview-note" style={{position:'absolute',
          top:'max(12px, env(safe-area-inset-top))',left:16,right:16,zIndex:3,textAlign:'center',pointerEvents:'none',
          color:'#FFFFFF',fontFamily:copy.bodyFont,fontSize:14,lineHeight:'20px'}}>
        <strong style={{display:'block',fontSize:16,lineHeight:'22px'}}>{copy.previewTitle}</strong>
      </div>}
      {staticReveal ? card : reduced===false && <GiftBox size={size} grow={1.16} theme="dark" cardUI neutralCard cardFace={ticketSource}
        label={copy.open} posterOnly={posterOnly} fallbackSprite={spriteSource}
        onReady={()=>{if(!staticRef.current&&phaseRef.current==='entering')move('sealed');}}
        onOpen={()=>{if(!staticRef.current&&phaseRef.current==='sealed'){interacted.current=true;move('opening');}}}
        onReveal={()=>{if(!staticRef.current)move('revealed');}}
        fallback={<img src={giftSource} alt="" style={{position:'absolute',top:'50%',left:'50%',width:size*.65,translate:'-50% -50%',height:'auto'}} />}>
        {card}
      </GiftBox>}
      {(phase==='entering'||phase==='opening')&&<div data-testid="reward-motion-status" role="status" aria-live="polite"
        style={{position:'absolute',bottom:'calc(84px + env(safe-area-inset-bottom))',left:24,right:24,zIndex:3,
          color:'#FFFFFF',fontSize:16,lineHeight:'24px',fontFamily:copy.bodyFont,textAlign:'center',pointerEvents:'none'}}>
        {phase==='entering'?copy.surprise:copy.opening}
      </div>}
      {(phase==='entering'||phase==='sealed'||phase==='opening')&&<SkipAnimation testID="reward-skip" locale={locale} onPress={()=>{interacted.current=true;skip();}}/>}
      {phase==='revealed'&&presentationOnly&&<SkipAnimation testID="reward-close" locale={locale} label={copy.close} onPress={dismiss}/>}
    </div>
    {phase!=='entering'&&phase!=='stowing'&&<CelebrationStars {...celebration}/>}
    {(phase==='sealed'||(phase==='revealed'&&!presentationOnly))&&<CelebrationHeadline key={phase} locale={locale} still={celebration.still}
      text={phase==='sealed'?copy.special:copy.yours} above={phase==='sealed'?gift/2+44:height/2-frame.top+36}/>}
  </View>;
}
const styles=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:30,overflow:'hidden'},
  veil:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(14,32,23,0.7)'},
});
