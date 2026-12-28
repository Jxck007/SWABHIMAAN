import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { giftOpeningSprite } from './reward-art';
import { rewardDuration } from './reward-motion';

// This is the existing reward engine's exact offline animation atlas, not a
// second reward implementation. Its 48 frames are arranged as 8×6. No frame
// contains a voucher or contact; the caller chooses what replaces the box.
const columns=8, rows=6, frames=columns*rows;
const openingMs=rewardDuration(3890);

export function ContactTicketGift({ reduced, onReveal }: { reduced:boolean; onReveal:()=>void }) {
  const { width,height }=useWindowDimensions();
  const size=Math.min(320, Math.max(120,width-48), Math.max(120,height*.52));
  const [frame,setFrame]=useState(0);
  const [playing,setPlaying]=useState(false);
  const started=useRef(false);
  const completed=useRef(false);
  const callback=useRef(onReveal);
  callback.current=onReveal;
  const complete=useCallback(()=>{
    if(completed.current)return;
    completed.current=true;
    callback.current();
  },[]);
  useEffect(()=>{
    if(!playing)return;
    if(reduced){complete();return;}
    let raf=0;
    let start:number|undefined;
    const tick=(now:number)=>{
      start??=now;
      const progress=Math.min(1,(now-start)/openingMs);
      setFrame(Math.min(frames-1,Math.floor(progress*frames)));
      if(progress<1)raf=requestAnimationFrame(tick);
      else complete();
    };
    raf=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(raf);
  },[complete,playing,reduced]);
  function unwrap(){
    if(started.current)return;
    started.current=true;
    if(reduced){complete();return;}
    setPlaying(true);
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Use free contact unlock"
      accessibilityState={{ busy:playing, disabled:playing }} disabled={playing}
      testID="contact-ticket-open-gift" onPress={unwrap} style={styles.action}>
      <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
        style={[styles.crop,{width:size,height:size}]}>
        <Image accessible={false} source={giftOpeningSprite} resizeMode="stretch"
          style={{position:'absolute',width:size*columns,height:size*rows,
            left:-(frame%columns)*size,top:-Math.floor(frame/columns)*size}}/>
      </View>
      {playing ? <Text accessibilityLiveRegion="polite" style={styles.caption}>Opening gift…</Text>
        : <Text style={styles.caption}>Open your first-contact gift</Text>}
    </Pressable>
  );
}
const styles=StyleSheet.create({
  action:{alignItems:'center',justifyContent:'center',minHeight:48},
  crop:{overflow:'hidden'},
  caption:{color:'#143624',fontSize:15,fontWeight:'700',textAlign:'center',height:30},
});
