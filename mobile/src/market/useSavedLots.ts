import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import type { ProduceLot } from './buyer-data';
import { parseSavedEntries, restoreSavedEntries, toggleSavedEntry, type SavedEntry } from './saved-lots';

const LEGACY_KEY='swabhimaan.buyer.saved-public-lots.v1';
export type RemovedSaved={entry:SavedEntry;index:number}[];
/**
 * Device-private public product IDs; independent of bids, contact or entitlement. There are no server accounts yet,
 * so the list lives on the device under a scope that an account ID can take later.
 */
export function useSavedLots(scope='device') {
  const key=`swabhimaan.buyer.saved-lots.v2:${scope}`, skipKey=`swabhimaan.buyer.saved-lots.remove-without-asking:${scope}`;
  const [entries,setEntries]=useState<SavedEntry[]>([]);
  const [ready,setReady]=useState(false);
  const [storageError,setStorageError]=useState(false);
  const [skipRemoveConfirm,setSkip]=useState(false);
  const latest=useRef<SavedEntry[]>([]);
  const pending=useRef(Promise.resolve());
  useEffect(()=>{
    let active=true;
    void Promise.all([AsyncStorage.getItem(key),AsyncStorage.getItem(LEGACY_KEY),AsyncStorage.getItem(skipKey)]).then(([raw,legacy,skip])=>{
      if(active){latest.current=parseSavedEntries(raw,legacy);setEntries(latest.current);setSkip(skip==='1');setReady(true);}
    }).catch(()=>{if(active)setStorageError(true);}); // Never overwrite existing IDs when hydration fails.
    return ()=>{active=false;};
  },[key,skipKey]);
  const write=useCallback((next:SavedEntry[])=>{
    latest.current=next;setEntries(next);
    pending.current=pending.current.then(()=>AsyncStorage.setItem(key,JSON.stringify(next))).then(()=>setStorageError(false)).catch(()=>setStorageError(true));
  },[key]);
  function toggle(id:string) {
    if(!ready)return;
    const next=toggleSavedEntry(latest.current,id,Date.now());
    if(next===latest.current)return;
    write(next);
    // A light tick on saving only; phones without haptics just stay quiet.
    if(next.some(entry=>entry.id===id)&&Platform.OS!=='web')void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(()=>{});
  }
  function remove(ids:string[]):RemovedSaved {
    const removed=latest.current.flatMap((entry,index)=>ids.includes(entry.id)?[{entry,index}]:[]);
    if(removed.length)write(latest.current.filter(entry=>!ids.includes(entry.id)));
    return removed;
  }
  const restore=(removed:RemovedSaved)=>write(restoreSavedEntries(latest.current,removed));
  /** Records what a newly saved lot says now. Lots carried over undated are left alone: nothing is known of then. */
  const remember=useCallback((lots:ProduceLot[])=>{
    let changed=false;
    const next=latest.current.map(entry=>{
      const lot=entry.savedAt!==null&&!entry.seen?lots.find(item=>item.id===entry.id):undefined;
      if(!lot)return entry;
      changed=true;
      return {...entry,seen:{title:lot.title,category:lot.category,price:lot.askingRate,qty:lot.availableKg}};
    });
    if(changed)write(next);
  },[write]);
  function skipConfirmFromNow(){setSkip(true);void AsyncStorage.setItem(skipKey,'1').catch(()=>setStorageError(true));}
  const ids=useMemo(()=>entries.map(entry=>entry.id),[entries]);
  return {ids,entries,ready,storageError,toggle,remove,restore,remember,skipRemoveConfirm,skipConfirmFromNow};
}
