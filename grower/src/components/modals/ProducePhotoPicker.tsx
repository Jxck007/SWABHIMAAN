import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Camera, ImagePlus, Plus, X, Check } from 'lucide-react';
import { MAX_PRODUCE_PHOTOS, prepareProducePhoto, produceCropRect, cropPreparedProducePhoto, PRODUCE_IMAGE_ACCEPT, ProducePhotoError, reviewProducePhotosSessionOnly, type PhotoFailure } from '../../domain/producePhotos';
import { ProduceImage } from '../ProduceImage';
import { photoLocale, producePhotoCopy } from './produce-photo-copy';
export function ProducePhotoPicker({photos,onChange,onBusy,requiredError=false}:{photos:string[];onChange:Dispatch<SetStateAction<string[]>>;onBusy:(busy:boolean)=>void;requiredError?:boolean}) {
 const [locale,setLocale]=useState(()=>photoLocale(document.documentElement.lang));
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<PhotoFailure|null>(null);
 const input=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null),alive=useRef(true),processing=useRef(false);
 const c=producePhotoCopy[locale];
 const [cropQueue,setCropQueue]=useState<string[]>([]),[cropping,setCropping]=useState(false);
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
 function release(){processing.current=false;setBusy(false);onBusy(false);}
 async function select(files:File[]) {
   if(!files.length||processing.current)return;
   processing.current=true;setBusy(true);onBusy(true);setError(null);
   const candidates:string[]=[];
   try{
     for(const file of files){
       if(!alive.current)return;
       if(photos.length+candidates.length>=MAX_PRODUCE_PHOTOS){setError('limit');break;}
       try{candidates.push(await prepareProducePhoto(file));}
       catch(err){if(alive.current)setError(err instanceof ProducePhotoError?err.reason:'decode');}
     }
   }finally{if(alive.current){if(candidates.length)setCropQueue(candidates);else release();}}
 }
 function nextCrop(){setCropQueue(prev=>prev.slice(1));if(cropQueue.length<=1)release();}
 async function confirmCrop(zoom:number,x:number,y:number){
   if(cropping||!cropQueue[0])return;
   setCropping(true);
   try{
     const data=await cropPreparedProducePhoto(cropQueue[0],zoom,x,y);
     if(!alive.current)return;
     if(photos.includes(data))setError('duplicate');
     else{onChange(prev=>prev.length<MAX_PRODUCE_PHOTOS&&!prev.includes(data)?[...prev,data]:prev);setError(null);}
     nextCrop();
   }catch(err){if(alive.current)setError(err instanceof ProducePhotoError?err.reason:'compress');}
   finally{if(alive.current)setCropping(false);}
 }
 const canAdd=photos.length<MAX_PRODUCE_PHOTOS&&!busy;
 function choose(){if(canAdd)input.current?.click();}
 const onFiles=(event:React.ChangeEvent<HTMLInputElement>)=>{const files=Array.from(event.currentTarget.files??[]);event.currentTarget.value='';void select(files);};
 function makeCover(index:number){onChange(prev=>[prev[index],...prev.filter((_,i)=>i!==index)]);}
 return <section aria-labelledby="produce-photo-label" data-testid="produce-photo-picker" className="space-y-2">
   <h3 id="produce-photo-label" className="font-display text-[16px] font-bold text-on-surface flex items-center justify-between gap-2">{c.title} <span className="font-normal text-on-surface-variant tabular-nums">{photos.length} / {MAX_PRODUCE_PHOTOS}</span></h3>
   <input ref={input} data-testid="produce-photo-input" type="file" accept={PRODUCE_IMAGE_ACCEPT} multiple className="hidden" onChange={onFiles}/>
   {canCamera&&<input ref={camera} data-testid="produce-camera-input" type="file" accept="image/*" capture="environment" className="hidden" onChange={onFiles}/>}
   {cropQueue[0]&&<ProduceCropEditor key={cropQueue[0]} src={cropQueue[0]} locale={locale} busy={cropping} onConfirm={confirmCrop} onCancel={nextCrop}/>}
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
     {!cropQueue.length&&photos.length<MAX_PRODUCE_PHOTOS&&<button ref={addControl} type="button" disabled={!canAdd} onClick={choose} aria-label={c.choose} aria-describedby={requiredError&&photos.length===0&&!error?"produce-photo-required":undefined} data-testid="produce-photo-add"
       className={`min-h-12 rounded-xl border border-dashed border-outline bg-surface-container-lowest text-primary font-semibold flex items-center gap-2 text-[13px] leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary-container disabled:opacity-50 ${photos.length===0?(canCamera?'min-h-[90px] flex-col justify-center px-2':'col-span-2 min-h-[82px] flex-col justify-center px-4'):'aspect-square flex-col justify-center px-1'}`}>
       {busy?<span aria-hidden="true" className="w-4 h-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin"/>:photos.length?<Plus size={22} aria-hidden="true"/>:<ImagePlus size={22} aria-hidden="true"/>}
       <span className="min-w-0 max-w-full text-center break-words [overflow-wrap:anywhere]">{busy?c.processing:photos.length?c.add:locale==='ta'?'படங்கள் தேர்வு':locale==='hi'?'फ़ोटो चुनें':'Choose photos'}</span>
     </button>}
     {!cropQueue.length&&canCamera&&photos.length===0&&<button type="button" disabled={!canAdd} data-testid="produce-photo-camera" aria-label={c.camera} onClick={()=>camera.current?.click()} className="min-h-[90px] rounded-xl border border-dashed border-outline bg-surface-container-lowest text-primary font-semibold flex flex-col items-center justify-center gap-1 text-[12px] leading-tight px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary-container disabled:opacity-50">
       <Camera size={20} aria-hidden="true"/>{c.camera}
     </button>}
   </div>
   {!cropQueue.length&&canCamera&&photos.length>0&&photos.length<MAX_PRODUCE_PHOTOS&&<button type="button" data-testid="produce-photo-camera" disabled={!canAdd} aria-label={c.camera} onClick={()=>camera.current?.click()} className="min-h-12 flex items-center gap-2 text-[13px] font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"><Camera size={18} aria-hidden="true"/>{c.camera}</button>}
   {(busy&&!cropQueue.length)||cropping?<p role="status" aria-live="polite" className="text-[12px] text-primary">{c.processing}</p>:<p className="text-[12px] text-on-surface-variant">{photos.length===0?(locale==='ta'?'3 படங்கள் வரை சேர்க்கலாம். முதல் படம் முதன்மைப் படம்.':locale==='hi'?'3 फ़ोटो तक जोड़ें। पहली फ़ोटो मुख्य होगी।':'Add up to 3 photos. First photo is the cover.'):photos.length>1?c.hint:''} <span>{reviewProducePhotosSessionOnly?c.sessionLocal:c.local}</span></p>}
   {requiredError&&photos.length===0&&!error&&<p id="produce-photo-required" role="alert" className="text-[12px] font-semibold text-error">{c.required}</p>}
   {error&&<p role="alert" className="text-[12px] font-semibold text-error" data-testid="produce-photo-error">{c.errors[error]}</p>}
 </section>;
}

function ProduceCropEditor({src,locale,busy,onConfirm,onCancel}:{src:string;locale:'en'|'ta'|'hi';busy:boolean;onConfirm:(zoom:number,x:number,y:number)=>void;onCancel:()=>void}){
 const copy={en:{title:'Crop photo',hint:'Drag to reposition or use the controls.',zoom:'Zoom',x:'Horizontal position',y:'Vertical position',cancel:'Cancel crop',done:'Confirm crop'},ta:{title:'படத்தை வெட்டு',hint:'இழுக்கவும் அல்லது கட்டுப்பாடுகளைப் பயன்படுத்தவும்.',zoom:'பெரிதாக்கு',x:'கிடைமட்ட நிலை',y:'செங்குத்து நிலை',cancel:'வெட்டுதலை ரத்து செய்',done:'வெட்டுதலை உறுதிசெய்'},hi:{title:'फ़ोटो क्रॉप करें',hint:'खींचकर या नियंत्रण से जगह बदलें।',zoom:'ज़ूम',x:'क्षैतिज स्थिति',y:'ऊर्ध्वाधर स्थिति',cancel:'क्रॉप रद्द करें',done:'क्रॉप की पुष्टि करें'}}[locale];
 const [zoom,setZoom]=useState(1),[x,setX]=useState(50),[y,setY]=useState(50),[ready,setReady]=useState(false);
 const image=useRef<HTMLImageElement|null>(null),canvas=useRef<HTMLCanvasElement>(null),drag=useRef<{id:number;px:number;py:number;x:number;y:number}|null>(null);
 useEffect(()=>{let active=true;const img=new Image();img.onload=()=>{if(active){image.current=img;setReady(true);}};img.src=src;return()=>{active=false;image.current=null;img.onload=null;};},[src]);
 useEffect(()=>{const img=image.current,cv=canvas.current;if(!ready||!img||!cv)return;const ctx=cv.getContext('2d');if(!ctx)return;const r=produceCropRect(img.naturalWidth,img.naturalHeight,zoom,x,y);ctx.clearRect(0,0,cv.width,cv.height);ctx.drawImage(img,r.sx,r.sy,r.side,r.side,0,0,cv.width,cv.height);},[ready,zoom,x,y]);
 const clamp=(v:number)=>Math.max(0,Math.min(100,v));
 return <section data-testid="produce-crop-editor" aria-label={copy.title} className="bg-surface-container-lowest rounded-xl border border-outline p-3 space-y-3">
   <h4 className="font-display text-[16px] font-bold text-on-surface">{copy.title}</h4>
   <canvas ref={canvas} width={256} height={256} data-testid="produce-crop-preview" aria-label={copy.title} role="img" className="mx-auto w-full max-w-[224px] aspect-square rounded-lg bg-surface-container-low touch-none cursor-grab" onPointerDown={e=>{if(busy)return;drag.current={id:e.pointerId,px:e.clientX,py:e.clientY,x,y};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{const d=drag.current,img=image.current;if(!d||d.id!==e.pointerId||!img||busy)return;const {side}=produceCropRect(img.naturalWidth,img.naturalHeight,zoom,x,y),width=e.currentTarget.getBoundingClientRect().width;if(img.naturalWidth>side)setX(clamp(d.x-(e.clientX-d.px)*side/width/(img.naturalWidth-side)*100));if(img.naturalHeight>side)setY(clamp(d.y-(e.clientY-d.py)*side/width/(img.naturalHeight-side)*100));}} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}/>
   <p className="text-[12px] text-on-surface-variant">{copy.hint}</p>
   <div className="space-y-1">
    {([['zoom',copy.zoom,zoom,setZoom,1,3,.05],['x',copy.x,x,setX,0,100,1],['y',copy.y,y,setY,0,100,1]] as const).map(([id,label,value,setter,min,max,step])=><label key={id} className="min-h-12 flex flex-col justify-center gap-1 text-[12px] font-semibold text-on-surface">{label}<input type="range" data-testid={`produce-crop-${id}`} min={min} max={max} step={step} value={value} disabled={busy} onChange={e=>setter(Number(e.target.value))} className="w-full min-h-7 accent-[var(--color-primary)]"/></label>)}
   </div>
   <div className="grid grid-cols-2 gap-2"><button type="button" data-testid="produce-crop-cancel" disabled={busy} onClick={onCancel} className="min-h-12 border border-outline rounded-xl text-primary text-[13px] font-semibold">{copy.cancel}</button><button type="button" data-testid="produce-crop-confirm" disabled={!ready||busy} onClick={()=>onConfirm(zoom,x,y)} className="min-h-12 flex justify-center items-center gap-1 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold disabled:opacity-60"><Check size={18} aria-hidden="true"/>{copy.done}</button></div>
 </section>;
}
