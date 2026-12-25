import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Camera, ChevronDown, Plus, X } from 'lucide-react';
import { PRESET_IMAGE_OPTIONS } from '../../data/seedData';
import { MAX_PRODUCE_PHOTOS, prepareProducePhoto, PRODUCE_IMAGE_ACCEPT, ProducePhotoError, type PhotoFailure } from '../../domain/producePhotos';
import { ProduceImage } from '../ProduceImage';
import { samplePhotoName, translator } from '../../display-copy';
import { photoLocale, producePhotoCopy } from './produce-photo-copy';
const env=(import.meta as unknown as {env?:Record<string,string|boolean>}).env;
// This constant is changed only in the synthetic-only review archive. Normal
// builds retain the local file picker; public review never opens a device file.
const reviewPhotosOnly=false;
const samplePhotosEnabled=reviewPhotosOnly||env?.DEV===true||env?.VITE_REVIEW_PHOTOS==='1';
export function ProducePhotoPicker({photos,onChange,onBusy,requiredError=false}:{photos:string[];onChange:Dispatch<SetStateAction<string[]>>;onBusy:(busy:boolean)=>void;requiredError?:boolean}) {
 const [locale,setLocale]=useState(()=>photoLocale(document.documentElement.lang));
 const [busy,setBusy]=useState(false),[showSamples,setShowSamples]=useState(false);
 const [error,setError]=useState<PhotoFailure|null>(null);
 const input=useRef<HTMLInputElement>(null),alive=useRef(true),processing=useRef(false);
 const c=producePhotoCopy[locale];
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
 function choose(){if(!canAdd)return;if(reviewPhotosOnly)setShowSamples(prev=>!prev);else input.current?.click();}
 function makeCover(index:number){onChange(prev=>[prev[index],...prev.filter((_,i)=>i!==index)]);}
 return <section aria-labelledby="produce-photo-label" data-testid="produce-photo-picker" className="space-y-2">
   <h3 id="produce-photo-label" className="text-[13px] font-semibold text-on-surface flex items-center justify-between gap-2">{c.title} <span className="font-normal text-on-surface-variant tabular-nums">({photos.length}/{MAX_PRODUCE_PHOTOS})</span></h3>
   {!reviewPhotosOnly&&<input ref={input} data-testid="produce-photo-input" type="file" accept={PRODUCE_IMAGE_ACCEPT} multiple className="hidden"
     onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';void select(files);}}/>}
   <div className="grid grid-cols-3 gap-2">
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
     {photos.length<MAX_PRODUCE_PHOTOS&&<button ref={addControl} type="button" disabled={!canAdd} onClick={choose} aria-label={reviewPhotosOnly?c.sample:c.choose} aria-expanded={reviewPhotosOnly?showSamples:undefined} aria-controls={reviewPhotosOnly&&showSamples?"produce-sample-grid":undefined} aria-describedby={requiredError&&photos.length===0&&!error?"produce-photo-required":undefined} data-testid="produce-photo-add"
       className={`min-h-12 rounded-xl border border-dashed border-outline bg-surface-container-low text-primary font-semibold flex items-center gap-2 text-[13px] leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary-container disabled:opacity-50 ${photos.length===0?'col-span-3 min-h-[60px] justify-start px-4':'aspect-square flex-col justify-center px-1'}`}>
       {busy?<span aria-hidden="true" className="w-4 h-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin"/>:photos.length?<Plus size={22} aria-hidden="true"/>:<Camera size={22} aria-hidden="true"/>}
       {busy?c.processing:reviewPhotosOnly?c.sample:c.add}{reviewPhotosOnly&&photos.length===0&&<ChevronDown size={18} aria-hidden="true" className={`ml-auto shrink-0 transition-transform motion-reduce:transition-none ${showSamples?'rotate-180':''}`}/>}
     </button>}
   </div>
   {busy?<p role="status" aria-live="polite" className="text-[12px] text-primary">{c.processing}</p>:photos.length>1?<p className="text-[12px] text-on-surface-variant">{c.hint}</p>:reviewPhotosOnly?<p className="text-[12px] text-on-surface-variant">{c.sampleNote}</p>:<p className="text-[12px] text-on-surface-variant">{c.formats} · {c.local}</p>}
   {(requiredError&&photos.length===0||error||samplePhotosEnabled&&(showSamples||!reviewPhotosOnly))&&<div className="space-y-1">
     {requiredError&&photos.length===0&&!error&&<p id="produce-photo-required" role="alert" className="text-[12px] font-semibold text-error">{c.required}</p>}
     {error&&<p role="alert" className="text-[12px] font-semibold text-error" data-testid="produce-photo-error">{c.errors[error]}</p>}
     {samplePhotosEnabled&&!reviewPhotosOnly&&<button type="button" disabled={busy} aria-expanded={showSamples} aria-controls={showSamples?"produce-sample-grid":undefined} onClick={()=>setShowSamples(prev=>!prev)} className="min-h-12 flex items-center gap-2 text-[13px] font-semibold text-primary">{showSamples?c.hideSample:c.sample}<ChevronDown size={16} aria-hidden="true" className={showSamples?'rotate-180':''}/></button>}
     {samplePhotosEnabled&&showSamples&&<>{!reviewPhotosOnly&&<p className="text-[12px] text-on-surface-variant">{c.sampleNote}</p>}<div id="produce-sample-grid" className="grid grid-cols-3 gap-2">
       {PRESET_IMAGE_OPTIONS.map(opt=><button type="button" key={opt.url} aria-label={samplePhotoName(opt.label,translator(locale))} aria-pressed={photos.includes(opt.url)}
         disabled={busy||(!photos.includes(opt.url)&&photos.length>=MAX_PRODUCE_PHOTOS)}
         className="rounded-lg overflow-hidden border-2 border-outline-variant aria-pressed:border-primary disabled:opacity-50"
         onClick={()=>{const selected=photos.includes(opt.url);onChange(prev=>selected?prev.filter(s=>s!==opt.url):[...prev,opt.url]);setError(null);if(reviewPhotosOnly){setShowSamples(false);if(selected||photos.length+1<MAX_PRODUCE_PHOTOS)restorePhotoFocus.current=true;}}}>
         <ProduceImage src={opt.url} alt={samplePhotoName(opt.label,translator(locale))} fit="contain" className="w-full aspect-square"/><span className="text-[11px]">{samplePhotoName(opt.label,translator(locale))}</span>
       </button>)}
     </div></>}
   </div>}
 </section>;
}
