import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { parseSavedLotIds, toggleSavedLotId } from './saved-lots';

const KEY='swabhimaan.buyer.saved-public-lots.v1';
/** Device-private public product IDs; independent of bids, contact or entitlement. */
export function useSavedLots() {
  const [ids,setIds]=useState<string[]>([]);
  const [ready,setReady]=useState(false);
  const [storageError,setStorageError]=useState(false);
  const latest=useRef<string[]>([]);
  const pending=useRef(Promise.resolve());
  useEffect(()=>{
    let active=true;
    void AsyncStorage.getItem(KEY).then(raw=>{
      if(active){latest.current=parseSavedLotIds(raw);setIds(latest.current);setReady(true);}
    }).catch(()=>{if(active)setStorageError(true);}); // Never overwrite existing IDs when hydration fails.
    return ()=>{active=false;};
  },[]);
  function toggle(id:string) {
    if(!ready)return;
    const next=toggleSavedLotId(latest.current,id);
    if(next===latest.current)return;
    latest.current=next;setIds(next);
    // A light tick on saving only; phones without haptics just stay quiet.
    if(next.includes(id)&&Platform.OS!=='web')void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(()=>{});
    pending.current=pending.current.then(()=>AsyncStorage.setItem(KEY,JSON.stringify(next))).then(()=>setStorageError(false)).catch(()=>setStorageError(true));
  }
  return {ids,ready,storageError,toggle};
}
