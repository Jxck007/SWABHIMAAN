import { Asset } from 'expo-asset';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useMotionPreference } from '../ui/useReducedMotion';
import GiftBox from './engine/GiftBox';
import { giftArt, voucherArt } from './reward-art';
import { rewardCopy } from './reward-copy';
import { rewardDuration } from './reward-motion';
import type { RewardProps } from './reward-props';

const srOnly = { position:'absolute',width:1,height:1,overflow:'hidden',clipPath:'inset(50%)' } as const;
export function FirstBidReward({visible, ...props}: RewardProps) {
  return visible ? <RewardView {...props} /> : null;
}

function RewardView({locale, onDismiss, profileTarget}: Omit<RewardProps,'visible'>) {
  const copy = rewardCopy[locale];
  const { width, height } = useWindowDimensions();
  const reduced = useMotionPreference();
  const [phase,setPhase] = useState<'entering'|'sealed'|'opening'|'revealed'>('entering');
  const dialog = useRef<HTMLDivElement>(null);
  const ticket = useRef<HTMLButtonElement>(null);
  const finished = useRef(false);
  const animation = useRef<Animation|null>(null);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  const giftSource = Asset.fromModule(giftArt).uri;
  const ticketSource = Asset.fromModule(voucherArt[locale]).uri;
  const size = Math.min(340,width*.86,height*.59);
  const dismiss = useCallback(() => {
    if (finished.current || phase === 'opening') return;
    finished.current = true;
    const card = ticket.current;
    const target = profileTarget.current as unknown as HTMLElement | null;
    if (phase !== 'revealed' || reduced !== false || !card || !target || !card.animate) {
      dismissRef.current(); return;
    }
    const from = card.getBoundingClientRect(), to = target.getBoundingClientRect();
    if (!to.width || to.bottom < 0 || to.top > window.innerHeight) {
      dismissRef.current(); return;
    }
    const dx = to.x+to.width/2-from.x-from.width/2;
    const dy = to.y+to.height/2-from.y-from.height/2;
    card.blur();
    animation.current = card.animate([
      {transform:'translate3d(0,0,0) scale(1)',opacity:1},
      {transform:`translate3d(${dx*.33}px,${dy*.48-26}px,0) rotate(-7deg) scale(.62)`,opacity:1,offset:.55},
      {transform:`translate3d(${dx}px,${dy}px,0) rotate(-11deg) scale(.09)`,opacity:0},
    ],{duration:rewardDuration(500),easing:'cubic-bezier(.3,0,.3,1)',fill:'forwards'});
    void animation.current.finished.then(() => dismissRef.current(), () => {});
  },[phase,profileTarget,reduced]);
  useEffect(()=>()=>animation.current?.cancel(),[]);
  useEffect(() => {
    if (phase !== 'sealed' && phase !== 'revealed') return;
    const frame = requestAnimationFrame(() => {
      dialog.current?.querySelector<HTMLButtonElement>(phase === 'sealed' ? '[data-testid="reward-box-touch"]' : '[data-testid="reward-voucher-save"]')?.focus({preventScroll:true});
    });
    return () => cancelAnimationFrame(frame);
  },[phase]);
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {event.preventDefault(); dismiss();}
      if (event.key === 'Tab') {
        event.preventDefault();
        dialog.current?.querySelector<HTMLElement>(phase==='revealed'?'[data-testid="reward-voucher-save"]':'[data-testid="reward-box-touch"]')?.focus({preventScroll:true});
      }
    };
    window.addEventListener('keydown',keys);
    return ()=>window.removeEventListener('keydown',keys);
  },[phase,dismiss]);
  return <View style={styles.overlay} testID="first-bid-reward">
    <BlurView testID="reward-backdrop-blur" intensity={38} tint="dark" style={StyleSheet.absoluteFill} />
    <View style={styles.veil} />
    <div ref={dialog} lang={locale} role="dialog" aria-modal="true" aria-label={copy.eyebrow}
      style={{position:'absolute',inset:0}} onClick={e => { if (e.target===e.currentTarget && phase==='revealed') dismiss(); }}
      data-testid="reward-backdrop-dismiss">
      <style>{'.sw-reward-action:focus-visible,[data-testid="reward-box-touch"]:focus-visible{outline:2px solid #f8df9c;outline-offset:5px}'}</style>
      {reduced !== null && <GiftBox size={size} grow={1.16} theme="dark" cardUI neutralCard cardFace={ticketSource}
        label={copy.open} onReady={()=>setPhase('sealed')}
        onOpen={()=>setPhase('opening')} onReveal={()=>setPhase('revealed')}
        fallback={<img src={giftSource} alt="" style={{position:'absolute',top:'50%',left:'50%',width:size*.65,translate:'-50% -50%',height:'auto'}} />}>
        <button ref={ticket} type="button" className="sw-reward-action" data-testid="reward-voucher-save"
          aria-describedby="reward-voucher-description" aria-label={copy.save} onClick={dismiss}
          style={{position:'absolute',left:'var(--voucher-left,50%)',top:'var(--voucher-top,50%)',
            width:`var(--voucher-width,${Math.min(276,width-52)}px)`,height:'var(--voucher-height,auto)',aspectRatio:'1.6',
            translate:'var(--voucher-translate,-50% -50%)',background:'transparent',border:0,padding:0,
            cursor:'pointer',borderRadius:14,pointerEvents:phase==='revealed'?'auto':'none'}}>
          <img alt="" src={ticketSource} width={640} height={400} draggable={false}
            style={{display:'block',width:'100%',height:'100%',objectFit:'fill'}} />
        </button>
        {phase==='revealed' && <div role="status" aria-live="polite" style={srOnly}>
          <span data-testid="reward-voucher-title">{locale==='en'?'1 free contact':copy.contact}</span>{' '}
          <span id="reward-voucher-description">{copy.terms}</span>
        </div>}
      </GiftBox>}
    </div>
  </View>;
}
const styles=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:30,overflow:'hidden'},
  veil:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(14,32,23,0.57)'},
});
