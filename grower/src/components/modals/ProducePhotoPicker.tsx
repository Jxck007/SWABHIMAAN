import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Camera, ImagePlus, Plus, X } from 'lucide-react';
import { MAX_PRODUCE_PHOTOS, prepareProducePhoto, PRODUCE_IMAGE_ACCEPT, ProducePhotoError, reviewProducePhotosSessionOnly, type PhotoFailure } from '../../domain/producePhotos';
import { ProduceImage } from '../ProduceImage';
import { photoLocale, producePhotoCopy } from './produce-photo-copy';
export function ProducePhotoPicker({photos,onChange,onBusy,requiredError=false}:{photos:string[];onChange:Dispatch<SetStateAction<string[]>>;onBusy:(busy:boolean)=>void;requiredError?:boolean}) {
 const [locale,setLocale]=useState(()=>photoLocale(document.documentElement.lang));
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<PhotoFailure|null>(null);
 const input=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null),alive=useRef(true),processing=useRef(false);
 const c=producePhotoCopy[locale];
 const canCamera=typeof navigator!=='undefined'&&(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Mac/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1));
 const addControl=useRef<HTMLButtonElement>(null),restorePhotoFocus=useRef(false);
 useEffect(()=>{
   if(restorePhotoFocus.current){restorePhotoFocus.current=false;addControl.current?.focus({preventScroll:true});}
 },[photos.length]);
 useEffect(()=>{
   alive.current=true;
   const observer=new MutationObserver(()=>setLocale(photoLocale(document.documentElement.lang)));
   observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
   return ()=>{alive.current=false;observer.disconnect();onBusy(false);};
 },[onBusy]);
 async function select(files:File[]) {
   if(!files.length||processing.current)return;
   processing.current=true;setBusy(true);onBusy(true);setError(null);
   let next=[...photos];
   try{
     for(const file of files){
       if(!alive.current)return;
       if(next.length>=MAX_PRODUCE_PHOTOS){setError('limit');break;}
       try{
         const data=await prepareProducePhoto(file);
         if(!alive.current)return;
         if(next.includes(data)){setError('duplicate');continue;}
         next=[...next,data];onChange(next);
       }catch(err){if(alive.current)setError(err instanceof ProducePhotoError?err.reason:'decode');}
     }
   }finally{
     processing.current=false;
     if(alive.current){setBusy(false);onBusy(false);}
   }
 }
 const canAdd=photos.length<MAX_PRODUCE_PHOTOS&&!busy;
 function choose(){if(canAdd)input.current?.click();}
 const onFiles=(event:React.ChangeEvent<HTMLInputElement>)=>{const files=Array.from(event.currentTarget.files??[]);event.currentTarget.value='';void select(files);};
 function makeCover(index:number){onChange(prev=>[prev[index],...prev.filter((_,i)=>i!==index)]);}
 return <section aria-labelledby="produce-photo-label" data-testid="produce-photo-picker" className="space-y-2">
   <h3 id="produce-photo-label" className="font-display text-[16px] font-bold text-on-surface flex items-center justify-between gap-2">{c.title} <span className="font-normal text-on-surface-variant tabular-nums">{photos.length} / {MAX_PRODUCE_PHOTOS}</span></h3>
   <input ref={input} data-testid="produce-photo-input" type="file" accept={PRODUCE_IMAGE_ACCEPT} multiple className="hidden" onChange={onFiles}/>
   {canCamera&&<input ref={camera} data-testid="produce-camera-input" type="file" accept="image/*" capture="environment" className="hidden" onChange={onFiles}/>}
   <div className={`grid gap-2 ${photos.length===0?'grid-cols-2':'grid-cols-3'}`}>
     {photos.map((src,index)=><div key={src} className="relative min-w-0 aspect-square">
       <button type="button" disabled={busy} aria-label={`${index===0?c.cover:c.makeCover} ${index+1}`} aria-pressed={index===0}
         onClick={()=>{if(index!==0)makeCover(index);}}
         className="relative block w-full h-full rounded-xl overflow-hidden border-2 border-outline-variant aria-pressed:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-80 disabled:opacity-60">
         <ProduceImage src={src} alt={`${c.photo} ${index+1}`} fit="contain" className="w-full h-full"/>
         {index===0&&<span data-testid="produce-photo-cover" className="absolute bottom-1 left-1 right-1 w-fit max-w-[calc(100%-0.5rem)] rounded-md bg-on-surface/85 px-1.5 py-0.5 text-[11px] leading-tight font-semibold text-white break-words">{c.cover}</span>}
       </button>
       <button type="button" disabled={busy} aria-label={`${c.remove} ${index+1}`}
         onClick={()=>{restorePhotoFocus.current=true;onChange(prev=>prev.filter((_,i)=>i!==index));setError(null);}}
         className="absolute z-10 top-0 right-0 w-12 h-12 flex items-start justify-end p-1.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-70 disabled:opacity-50">
         <span className="grid place-items-center w-6 h-6 rounded-full bg-on-surface/90 text-white shadow-sm"><X size={14} strokeWidth={2.5} aria-hidden="true"/></span>
       </button>
     </div>)}
     {photos.length<MAX_PRODUCE_PHOTOS&&<button ref={addControl} type="button" disabled={!canAdd} onClick={choose} aria-label={c.choose} aria-describedby={requiredError&&photos.length===0&&!error?"produce-photo-required":undefined} data-testid="produce-photo-add"
       className={`min-h-12 rounded-xl border border-dashed border-outline bg-surface-container-lowest text-primary font-semibold flex items-center gap-2 text-[13px] leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary-container disabled:opacity-50 ${photos.length===0?(canCamera?'min-h-[90px] flex-col justify-center px-2':'col-span-2 min-h-[82px] flex-col justify-center px-4'):'aspect-square flex-col justify-center px-1'}`}>
       {busy?<span aria-hidden="true" className="w-4 h-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin"/>:photos.length?<Plus size={22} aria-hidden="true"/>:<ImagePlus size={22} aria-hidden="true"/>}
       <span className="min-w-0 max-w-full text-center break-words [overflow-wrap:anywhere]">{busy?c.processing:photos.length?c.add:locale==='ta'?'படங்கள் தேர்வு':locale==='hi'?'फ़ोटो चुनें':'Choose photos'}</span>
     </button>}
     {canCamera&&photos.length===0&&<button type="button" disabled={!canAdd} data-testid="produce-photo-camera" aria-label={c.camera} onClick={()=>camera.current?.click()} className="min-h-[90px] rounded-xl border border-dashed border-outline bg-surface-container-lowest text-primary font-semibold flex flex-col items-center justify-center gap-1 text-[12px] leading-tight px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary-container disabled:opacity-50">
       <Camera size={20} aria-hidden="true"/>{c.camera}
     </button>}
   </div>
   {canCamera&&photos.length>0&&photos.length<MAX_PRODUCE_PHOTOS&&<button type="button" data-testid="produce-photo-camera" disabled={!canAdd} aria-label={c.camera} onClick={()=>camera.current?.click()} className="min-h-12 flex items-center gap-2 text-[13px] font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"><Camera size={18} aria-hidden="true"/>{c.camera}</button>}
   {busy?<p role="status" aria-live="polite" className="text-[12px] text-primary">{c.processing}</p>:<p className="text-[12px] text-on-surface-variant">{photos.length===0?(locale==='ta'?'3 படங்கள் வரை சேர்க்கலாம். முதல் படம் முதன்மைப் படம்.':locale==='hi'?'3 फ़ोटो तक जोड़ें। पहली फ़ोटो मुख्य होगी।':'Add up to 3 photos. First photo is the cover.'):photos.length>1?c.hint:''} <span>{reviewProducePhotosSessionOnly?c.sessionLocal:c.local}</span></p>}
   {requiredError&&photos.length===0&&!error&&<p id="produce-photo-required" role="alert" className="text-[12px] font-semibold text-error">{c.required}</p>}
   {error&&<p role="alert" className="text-[12px] font-semibold text-error" data-testid="produce-photo-error">{c.errors[error]}</p>}
 </section>;
}
