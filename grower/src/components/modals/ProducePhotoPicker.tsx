import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Camera, Plus, X } from 'lucide-react';
import { PRESET_IMAGE_OPTIONS } from '../../data/seedData';
import { MAX_PRODUCE_PHOTOS, prepareProducePhoto, PRODUCE_IMAGE_ACCEPT, ProducePhotoError, type PhotoFailure } from '../../domain/producePhotos';
import { ProduceImage } from '../ProduceImage';
import { photoLocale, producePhotoCopy } from './produce-photo-copy';
const env=(import.meta as unknown as {env?:Record<string,string|boolean>}).env;
const samplePhotosEnabled=env?.DEV===true||env?.VITE_REVIEW_PHOTOS==='1';
export function ProducePhotoPicker({photos,onChange,onBusy,requiredError=false}:{photos:string[];onChange:Dispatch<SetStateAction<string[]>>;onBusy:(busy:boolean)=>void;requiredError?:boolean}) {
 const [locale,setLocale]=useState(()=>photoLocale(document.documentElement.lang));
 const [busy,setBusy]=useState(false),[showSamples,setShowSamples]=useState(false);
 const [error,setError]=useState<PhotoFailure|null>(null);
 const input=useRef<HTMLInputElement>(null),alive=useRef(true),processing=useRef(false);
 const c=producePhotoCopy[locale];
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
 function makeCover(index:number){onChange(prev=>[prev[index],...prev.filter((_,i)=>i!==index)]);}
 return <section aria-labelledby="produce-photo-label" data-testid="produce-photo-picker" className="space-y-2">
   <h3 id="produce-photo-label" className="text-[14px] font-semibold text-on-surface">{c.title} ({photos.length}/{MAX_PRODUCE_PHOTOS})</h3>
   <p className="text-[12px] text-on-surface-variant">{c.hint}</p>
   <input ref={input} data-testid="produce-photo-input" type="file" accept={PRODUCE_IMAGE_ACCEPT} multiple className="hidden"
     onChange={event=>{const files=Array.from(event.target.files??[]);event.target.value='';void select(files);}}/>
   <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-3 space-y-3">
     {photos.length>0&&<div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
       {photos.map((src,index)=><div key={src} className="min-w-0 rounded-xl bg-surface-container-lowest p-2 space-y-1">
         <ProduceImage src={src} alt={`${c.photo} ${index+1}`} fit="contain" className="w-full aspect-[4/3] rounded-lg"/>
         {index===0?<p data-testid="produce-photo-cover" className="min-h-11 flex items-center text-[12px] font-semibold text-primary">{c.cover}</p>:
           <button type="button" disabled={busy} onClick={()=>makeCover(index)} className="min-h-11 w-full text-[12px] font-semibold text-primary text-left">{c.makeCover}</button>}
         <button type="button" disabled={busy} aria-label={`${c.remove} ${index+1}`} onClick={()=>{onChange(prev=>prev.filter((_,i)=>i!==index));setError(null);}}
           className="min-h-11 w-full rounded-lg border border-outline-variant text-error flex items-center justify-center gap-1 text-[12px] font-semibold"><X size={16}/>{c.remove}</button>
       </div>)}
     </div>}
     <button type="button" disabled={!canAdd} onClick={choose} className="min-h-12 w-full rounded-xl border border-primary text-primary font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
       {photos.length?<Plus size={18}/>:<Camera size={18}/>} {busy?c.processing:c.choose}
     </button>
     <p className="text-[11px] text-on-surface-variant">{c.formats}</p>
     {busy&&<p role="status" aria-live="polite" className="text-[12px] text-primary">{c.processing}</p>}
     {requiredError&&photos.length===0&&!error&&<p role="alert" className="text-[12px] font-semibold text-error">{c.required}</p>}
     {error&&<p role="alert" className="text-[12px] font-semibold text-error" data-testid="produce-photo-error">{c.errors[error]}</p>}
     {samplePhotosEnabled&&<button type="button" disabled={busy} onClick={()=>setShowSamples(prev=>!prev)} className="min-h-11 text-[12px] font-semibold text-on-surface-variant">{showSamples?c.hideSample:c.sample}</button>}
     {samplePhotosEnabled&&showSamples&&<><p className="text-[12px] text-on-surface-variant">{c.sampleNote}</p><div className="grid grid-cols-3 gap-2">
       {PRESET_IMAGE_OPTIONS.map(opt=><button type="button" key={opt.url} aria-label={opt.label} aria-pressed={photos.includes(opt.url)}
         disabled={busy||(!photos.includes(opt.url)&&photos.length>=MAX_PRODUCE_PHOTOS)}
         className="rounded-lg overflow-hidden border-2 border-outline-variant aria-pressed:border-primary disabled:opacity-50"
         onClick={()=>{onChange(prev=>prev.includes(opt.url)?prev.filter(s=>s!==opt.url):[...prev,opt.url]);setError(null);}}>
         <ProduceImage src={opt.url} alt={opt.label} fit="contain" className="w-full aspect-square"/><span className="text-[11px]">{opt.label}</span>
       </button>)}
     </div></>}
   </div>
   <p className="text-[11px] text-on-surface-variant">{c.local}</p>
 </section>;
}
