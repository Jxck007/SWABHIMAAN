import { type ThemeColors, lightColors, motion, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles, useTheme, appearanceColor } from '../ui/theme';
import { useEffect, useRef, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Image, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { ActionSheet, type SheetAction } from '../ui/ActionSheet';
import { LoadingMotion } from '../ui/LoadingMotion';
import { SavingButton } from '../ui/SavingButton';
import { settingsCopy } from './settings-copy';
import { SetupField } from '../setup/SetupField';
import { avatarAccept, loadAvatar, encodeAvatar, isSessionAvatar, normalizeRotation, rotatedDimensions, sampleAvatar, type AvatarCrop, type AvatarRotation } from './profile-photo';
import { profileCopy } from './copy';
import { chooseNativePhoto } from '../setup/native-photo';

// iOS has no profile picker in its native module yet.
const canChoose=Platform.OS==='web'||Platform.OS==='android';
const orchardSample=require('../../assets/market/shimla_apples.jpg');
export function AccountAvatar({name,photo,locale,large=false,size}:{name:string;photo?:string;locale:Locale;large?:boolean;size?:number}){
  const styles = useThemedStyles(createStyles);
  const initials=name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toLocaleUpperCase();
  return <View aria-hidden style={[styles.avatar,large&&styles.avatarLarge,size!==undefined&&{width:size,height:size,borderRadius:size/2}]}>
    {photo?<Image testID={large?'profile-photo-preview':'profile-avatar-photo'}
      source={photo===sampleAvatar?orchardSample:{uri:photo}} accessible={false}
      style={styles.avatarImage} resizeMode="cover"/>:initials?
      <Text style={[styles.initials,{fontFamily:languageFonts(locale,Platform.OS==='web').strong},large&&styles.largeInitials,size!==undefined&&{fontSize:Math.round(size*.36),lineHeight:Math.round(size*.45)}]}>{initials}</Text>:
      <View style={[styles.person,large&&styles.personLarge]}>
        <View style={styles.personHead}/><View style={styles.personBody}/>
      </View>}
  </View>;
}

type CropBox = { x: number; y: number; edge: number };
type Corner = 'nw' | 'ne' | 'sw' | 'se';
const MAX_STAGE = 276;
const MIN_EDGE_FRAC = 0.24;

function fitImage(natW: number, natH: number, rotation: AvatarRotation) {
  const dims = rotatedDimensions(natW, natH, rotation);
  const scale = Math.min(MAX_STAGE / dims.width, MAX_STAGE / dims.height);
  return { w: Math.max(1, Math.round(dims.width * scale)), h: Math.max(1, Math.round(dims.height * scale)), dims };
}

function defaultBox(w: number, h: number): CropBox {
  const edge = Math.min(w, h);
  return { x: (w - edge) / 2, y: (h - edge) / 2, edge };
}

function clampBox(box: CropBox, w: number, h: number): CropBox {
  const maxEdge = Math.min(w, h);
  const minEdge = Math.max(36, maxEdge * MIN_EDGE_FRAC);
  const edge = Math.min(maxEdge, Math.max(minEdge, box.edge));
  const x = Math.min(w - edge, Math.max(0, box.x));
  const y = Math.min(h - edge, Math.max(0, box.y));
  return { x, y, edge };
}

function boxToAvatarCrop(box: CropBox, w: number, h: number, rotation: AvatarRotation): AvatarCrop {
  const maxEdge = Math.min(w, h);
  const zoom = Math.min(3, Math.max(1, maxEdge / Math.max(1, box.edge)));
  const availX = Math.max(0, w - box.edge);
  const availY = Math.max(0, h - box.edge);
  const x = availX > 0.5 ? Math.min(1, Math.max(0, box.x / availX)) : 0.5;
  const y = availY > 0.5 ? Math.min(1, Math.max(0, box.y / availY)) : 0.5;
  return { zoom, x, y, rotation };
}

export function EditProfileSheet({locale,photoFirst=false,accountName,accountPhoto,onSave,onClose}:{
  /** Opens straight on the photo choices, for a tap on the profile picture. */
  photoFirst?:boolean;locale:Locale;accountName:string;accountPhoto?:string;
  onSave:(name:string,photo:string|null)=>void;onClose:()=>void;
}){
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const c=profileCopy[locale], fonts=languageFonts(locale,Platform.OS==='web');
  const rotateLabel = locale === 'ta' ? '90° சுழற்று' : locale === 'hi' ? '90° घुमाएँ' : 'Rotate 90°';
  const [name,setName]=useState(accountName);
  const [photo,setPhoto]=useState(accountPhoto);
  const [busy,setBusy]=useState(false),[error,setError]=useState(false);
  const [choosing,setChoosing]=useState(photoFirst&&canChoose);
  const [saved,setSaved]=useState(false);
  const leave=useRef(onClose);leave.current=onClose;
  const [source,setSource]=useState<HTMLImageElement|null>(null);
  const [rotation,setRotation]=useState<AvatarRotation>(0);
  const [box,setBox]=useState<CropBox>({ x: 0, y: 0, edge: MAX_STAGE });
  const [active,setActive]=useState(false);
  const input=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null),previewCanvas=useRef<HTMLCanvasElement>(null),attempt=useRef(0);
  const stageRef=useRef<HTMLDivElement>(null);
  const boxRef=useRef(box);
  boxRef.current=box;
  const pointers=useRef<Map<number,{x:number;y:number}>>(new Map());
  const gesture=useRef<
    | {kind:'pan';pointerId:number;px:number;py:number;box:CropBox}
    | {kind:'resize';pointerId:number;corner:Corner;px:number;py:number;box:CropBox}
    | {kind:'pinch';dist:number;box:CropBox}
    | null
  >(null);
  const web=Platform.OS==='web';
  const canCamera=!web?canChoose:typeof navigator!=='undefined'&&(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Mac/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1));
  const stage=source?fitImage(source.naturalWidth,source.naturalHeight,rotation):null;
  useEffect(()=>()=>{attempt.current++;},[]);
  // The change is saved at once; the check stays just long enough to be read.
  useEffect(()=>{
    if(!saved)return;
    const timer=setTimeout(()=>leave.current(),motion.savedHold);
    return ()=>clearTimeout(timer);
  },[saved]);
  const save=()=>{if(saved)return;Keyboard.dismiss();onSave(name,photo??null);setSaved(true);};
  useEffect(()=>{
    if(!source)return;
    const fitted=fitImage(source.naturalWidth,source.naturalHeight,rotation);
    setBox(defaultBox(fitted.w,fitted.h));
  },[source,rotation]);
  // Non-passive wheel zoom on desktop so trackpad/scroll zooms the grid smoothly.
  useEffect(()=>{
    const el=stageRef.current;
    if(!el||!stage)return;
    const onWheel=(event:WheelEvent)=>{
      event.preventDefault();
      const cur=boxRef.current;
      const factor=Math.exp(event.deltaY*0.0022);
      const nextEdge=cur.edge*factor;
      const cx=cur.x+cur.edge/2,cy=cur.y+cur.edge/2;
      setBox(clampBox({x:cx-nextEdge/2,y:cy-nextEdge/2,edge:nextEdge},stage.w,stage.h));
    };
    el.addEventListener('wheel',onWheel,{passive:false});
    return ()=>el.removeEventListener('wheel',onWheel);
  },[stage]);
  const dirty=name.trim()!==accountName.trim()||photo!==accountPhoto;
  const valid=!!name.trim()||name.trim()===accountName.trim();
  const pick=async(file?:File)=>{
    if(!file)return;
    const id=++attempt.current;
    setBusy(true);setError(false);
    try{
      const image=await loadAvatar(file);
      if(attempt.current===id){setRotation(0);setSource(image);}
    }catch{if(attempt.current===id){setError(true);}}
    finally{if(attempt.current===id)setBusy(false);}
  };
  const pickNative=async(fromCamera:boolean)=>{
    const id=++attempt.current;
    setBusy(true);setError(false);
    try{
      const value=await chooseNativePhoto(fromCamera,true);
      if(attempt.current!==id||value===null)return;
      const next='data:image/jpeg;base64,'+value;
      if(isSessionAvatar(next))setPhoto(next);else setError(true);
    }catch{if(attempt.current===id)setError(true);}
    finally{if(attempt.current===id)setBusy(false);}
  };
  const cancelCrop=()=>{setSource(null);setRotation(0);setError(false);};
  const commitCrop=()=>{
    if(!source||!stage)return;
    try{
      const crop=boxToAvatarCrop(boxRef.current,stage.w,stage.h,rotation);
      setPhoto(encodeAvatar(source,crop));
      cancelCrop();
    }catch{setError(true);}
  };
  const rotate=()=>{setRotation(current=>normalizeRotation(current+90));};
  const remove=()=>{attempt.current++;setBusy(false);setError(false);setPhoto(undefined);cancelCrop();};
  const action=photo?c.changePhoto:c.addPhoto;
  const fileChange=(event:React.ChangeEvent<HTMLInputElement>)=>{
    const file=event.currentTarget.files?.[0];event.currentTarget.value='';void pick(file);
  };
  const choose=()=>{Keyboard.dismiss();setError(false);setChoosing(true);};
  const photoActions:SheetAction[]=[
    ...(canCamera?[{label:c.takePhoto,icon:'camera' as const,testID:'profile-photo-camera',onPress:()=>{if(web)camera.current?.click();else void pickNative(true);}}]:[]),
    {label:c.chooseFiles,icon:'image',testID:'profile-photo-files',onPress:()=>{if(web)input.current?.click();else void pickNative(false);}},
    ...(photo?[{label:c.removePhoto,icon:'trash-2' as const,testID:'profile-remove-photo',destructive:true,onPress:remove}]:[]),
  ];
  const beginPinch=()=>{
    if(pointers.current.size<2)return;
    const [a,b]=Array.from(pointers.current.values());
    gesture.current={kind:'pinch',dist:Math.max(12,Math.hypot(b.x-a.x,b.y-a.y)),box:boxRef.current};
    setActive(true);
  };
  const startPan=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(!stage)return;
    event.stopPropagation();
    stageRef.current?.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.current.size>=2){beginPinch();return;}
    gesture.current={kind:'pan',pointerId:event.pointerId,px:event.clientX,py:event.clientY,box:boxRef.current};
    setActive(true);
  };
  const startResize=(corner:Corner)=>(event:React.PointerEvent<HTMLButtonElement>)=>{
    if(!stage)return;
    event.stopPropagation();
    stageRef.current?.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.current.size>=2){beginPinch();return;}
    gesture.current={kind:'resize',pointerId:event.pointerId,corner,px:event.clientX,py:event.clientY,box:boxRef.current};
    setActive(true);
  };
  const onStageMove=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(!stage)return;
    if(pointers.current.has(event.pointerId))pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    const g=gesture.current;if(!g)return;
    if(g.kind==='pinch'&&pointers.current.size>=2){
      const [a,b]=Array.from(pointers.current.values());
      const dist=Math.max(12,Math.hypot(b.x-a.x,b.y-a.y));
      const nextEdge=g.box.edge*(g.dist/dist);
      const cx=g.box.x+g.box.edge/2,cy=g.box.y+g.box.edge/2;
      setBox(clampBox({x:cx-nextEdge/2,y:cy-nextEdge/2,edge:nextEdge},stage.w,stage.h));
      return;
    }
    if(g.kind==='pan'&&g.pointerId===event.pointerId){
      setBox(clampBox({x:g.box.x+(event.clientX-g.px),y:g.box.y+(event.clientY-g.py),edge:g.box.edge},stage.w,stage.h));
      return;
    }
    if(g.kind==='resize'&&g.pointerId===event.pointerId){
      const dx=event.clientX-g.px,dy=event.clientY-g.py;
      const sx=g.corner.includes('w')?-dx:dx;
      const sy=g.corner.includes('n')?-dy:dy;
      const delta=Math.abs(sx)>=Math.abs(sy)?sx:sy;
      const maxByCorner=Math.min(
        stage.w,
        stage.h,
        g.corner.includes('w')?g.box.x+g.box.edge:stage.w-g.box.x,
        g.corner.includes('n')?g.box.y+g.box.edge:stage.h-g.box.y,
      );
      const minEdge=Math.max(36,Math.min(stage.w,stage.h)*MIN_EDGE_FRAC);
      const nextEdge=Math.min(maxByCorner,Math.max(minEdge,g.box.edge+delta));
      const x=g.corner.includes('w')?g.box.x+g.box.edge-nextEdge:g.box.x;
      const y=g.corner.includes('n')?g.box.y+g.box.edge-nextEdge:g.box.y;
      setBox(clampBox({x,y,edge:nextEdge},stage.w,stage.h));
    }
  };
  const endPointer=(event:React.PointerEvent<HTMLDivElement>)=>{
    pointers.current.delete(event.pointerId);
    if(pointers.current.size<2&&gesture.current?.kind==='pinch'){gesture.current=null;setActive(false);return;}
    if(gesture.current&&gesture.current.kind!=='pinch'&&gesture.current.pointerId===event.pointerId){gesture.current=null;setActive(false);}
  };
  const onFrameKey=(event:React.KeyboardEvent<HTMLDivElement>)=>{
    if(!stage)return;
    const step=event.shiftKey?20:8;
    const cur=boxRef.current;
    if(event.key==='ArrowLeft'){event.preventDefault();setBox(clampBox({...cur,x:cur.x-step},stage.w,stage.h));}
    else if(event.key==='ArrowRight'){event.preventDefault();setBox(clampBox({...cur,x:cur.x+step},stage.w,stage.h));}
    else if(event.key==='ArrowUp'){event.preventDefault();setBox(clampBox({...cur,y:cur.y-step},stage.w,stage.h));}
    else if(event.key==='ArrowDown'){event.preventDefault();setBox(clampBox({...cur,y:cur.y+step},stage.w,stage.h));}
    else if(event.key==='+'||event.key==='='){event.preventDefault();const e=cur.edge*0.88;setBox(clampBox({x:cur.x+(cur.edge-e)/2,y:cur.y+(cur.edge-e)/2,edge:e},stage.w,stage.h));}
    else if(event.key==='-'||event.key==='_'){event.preventDefault();const e=cur.edge*1.14;setBox(clampBox({x:cur.x+(cur.edge-e)/2,y:cur.y+(cur.edge-e)/2,edge:e},stage.w,stage.h));}
  };
  const corners: {id:Corner;style:React.CSSProperties;arm:React.CSSProperties;cursor:string}[] = [
    {id:'nw',style:{top:-12,left:-12,alignItems:'flex-start',justifyContent:'flex-start',padding:10},arm:{borderTop:'3.5px solid #FFFFFF',borderLeft:'3.5px solid #FFFFFF'},cursor:'nwse-resize'},
    {id:'ne',style:{top:-12,right:-12,alignItems:'flex-start',justifyContent:'flex-end',padding:10},arm:{borderTop:'3.5px solid #FFFFFF',borderRight:'3.5px solid #FFFFFF'},cursor:'nesw-resize'},
    {id:'sw',style:{bottom:-12,left:-12,alignItems:'flex-end',justifyContent:'flex-start',padding:10},arm:{borderBottom:'3.5px solid #FFFFFF',borderLeft:'3.5px solid #FFFFFF'},cursor:'nesw-resize'},
    {id:'se',style:{bottom:-12,right:-12,alignItems:'flex-end',justifyContent:'flex-end',padding:10},arm:{borderBottom:'3.5px solid #FFFFFF',borderRight:'3.5px solid #FFFFFF'},cursor:'nwse-resize'},
  ];
  useEffect(()=>{
    if(!source||!stage||!previewCanvas.current)return;
    const cvs=previewCanvas.current;
    const dpr=Math.min(2,typeof window!=='undefined'?window.devicePixelRatio||1:1);
    cvs.width=Math.max(1,Math.round(stage.w*dpr));
    cvs.height=Math.max(1,Math.round(stage.h*dpr));
    const ctx=cvs.getContext('2d');
    if(!ctx)return;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,cvs.width,cvs.height);
    ctx.translate(cvs.width/2,cvs.height/2);
    ctx.rotate((rotation*Math.PI)/180);
    const drawW=rotation%180!==0?cvs.height:cvs.width;
    const drawH=rotation%180!==0?cvs.width:cvs.height;
    ctx.drawImage(source,-drawW/2,-drawH/2,drawW,drawH);
  },[source,stage,rotation]);
  return <AppBottomSheet locale={locale} title={source?c.cropPhoto:c.edit} closeLabel={c.cancel} lockPassiveDismiss={!choosing&&(dirty||busy||!!source||saved)}
    onDismissRequest={choosing?()=>setChoosing(false):undefined}
    overlay={choosing?<ActionSheet locale={locale} title={c.photo} message={c.localPhoto} cancelLabel={c.cancel} actions={photoActions} onClose={()=>setChoosing(false)}/>:undefined} onClose={source?cancelCrop:onClose}
    footer={source?undefined:<SavingButton testID="profile-save-edits" label={c.save} saved={saved} savedLabel={settingsCopy[locale].saved} onPress={save}
      disabled={busy||!valid||!dirty} labelFontFamily={fonts.strong} accessibilityLanguage={locale}/>}>
    <View style={styles.form}>
      {web&&<input ref={input} data-testid="profile-photo-input" type="file" accept={avatarAccept} tabIndex={-1} style={{display:'none'}} onChange={fileChange}/>}
      {web&&canCamera&&<input ref={camera} data-testid="profile-camera-input" type="file" accept="image/*" capture="user" tabIndex={-1} style={{display:'none'}} onChange={fileChange}/>}
      {source&&web&&stage?<View style={styles.cropEditor} testID="profile-crop-editor">
        <div ref={stageRef} data-testid="profile-crop-stage"
          onPointerDown={event=>{pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});if(pointers.current.size>=2){event.currentTarget.setPointerCapture(event.pointerId);beginPinch();}}}
          onPointerMove={onStageMove} onPointerUp={endPointer} onPointerCancel={endPointer}
          style={{width:'100%',maxWidth:320,minHeight:220,borderRadius:16,background:'#0D1510',padding:16,display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden',userSelect:'none',touchAction:'none',boxSizing:'border-box'}}>
          <div style={{position:'relative',width:stage.w,height:stage.h,flexShrink:0,overflow:'hidden'}}>
            <canvas ref={previewCanvas} data-testid="profile-crop-preview" aria-hidden="true" style={{
              position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',userSelect:'none',display:'block',
            }}/>
            <div data-testid="profile-crop-frame" role="application" tabIndex={0} aria-label={c.cropPhoto}
              onPointerDown={startPan} onKeyDown={onFrameKey}
              style={{
                position:'absolute',left:box.x,top:box.y,width:box.edge,height:box.edge,
                border:'1px solid rgba(255,255,255,0.9)',boxShadow:'0 0 0 9999px rgba(8,15,11,0.62)',
                touchAction:'none',cursor:active?'grabbing':'grab',boxSizing:'border-box',
              }}>
              {/* WhatsApp-style 3×3 rule-of-thirds grid */}
              <div aria-hidden="true" style={{pointerEvents:'none',position:'absolute',inset:0,opacity:active?0.95:0.65,transition:'opacity 150ms ease'}}>
                <span style={{position:'absolute',top:0,bottom:0,left:'33.333%',width:1,background:'rgba(255,255,255,0.85)'}}/>
                <span style={{position:'absolute',top:0,bottom:0,left:'66.666%',width:1,background:'rgba(255,255,255,0.85)'}}/>
                <span style={{position:'absolute',left:0,right:0,top:'33.333%',height:1,background:'rgba(255,255,255,0.85)'}}/>
                <span style={{position:'absolute',left:0,right:0,top:'66.666%',height:1,background:'rgba(255,255,255,0.85)'}}/>
              </div>
              {corners.map(corner=><button key={corner.id} type="button" tabIndex={-1}
                aria-label={corner.id} data-testid={`profile-crop-grip-${corner.id}`}
                onPointerDown={startResize(corner.id)}
                style={{position:'absolute',width:44,height:44,display:'flex',border:0,background:'transparent',touchAction:'none',cursor:corner.cursor,boxSizing:'border-box',...corner.style}}>
                <span aria-hidden="true" style={{display:'block',width:20,height:20,filter:'drop-shadow(0 1px 1px rgba(0,0,0,0.5))',...corner.arm}}/>
              </button>)}
            </div>
          </div>
        </div>
        <View style={styles.cropToolbar}>
          <Pressable testID="profile-crop-cancel" accessibilityRole="button" accessibilityLabel={c.cancel} onPress={cancelCrop}
            style={({pressed})=>[styles.cropIconBtn,styles.cropCancelBtn,pressed&&styles.cropBtnPressed]}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6L18 18M18 6L6 18" stroke={colors.text} strokeWidth="2.4" strokeLinecap="round"/>
            </svg>
          </Pressable>
          <Pressable testID="profile-crop-rotate" accessibilityRole="button" accessibilityLabel={rotateLabel} onPress={rotate}
            style={({pressed})=>[styles.cropIconBtn,styles.cropRotateBtn,pressed&&styles.cropBtnPressed]}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5" stroke={colors.primary} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M20 3.5v5h-5" stroke={colors.primary} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </Pressable>
          <Pressable testID="profile-apply-crop" accessibilityRole="button" accessibilityLabel={c.usePhoto} onPress={commitCrop}
            style={({pressed})=>[styles.cropIconBtn,styles.cropConfirmBtn,pressed&&styles.cropBtnPressed]}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 12.5L9.8 17.2L19 7" stroke={colors.onPrimary} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </Pressable>
        </View>
      </View>:<>
        <View style={styles.photoCard}>
          <Pressable
            testID="profile-choose-photo"
            accessibilityRole="button"
            accessibilityLabel={action}
            disabled={!canChoose || busy}
            accessibilityState={{ disabled: !canChoose || busy, busy }}
            onPress={choose}
            style={({ pressed }) => [styles.avatarButton, pressed && canChoose && styles.avatarPressed]}
          >
            <View style={styles.avatarRing}>
              <AccountAvatar name={name} photo={photo} locale={locale} large size={96} />
              {busy && <View style={styles.avatarBusy}><LoadingMotion size={36} color={lightColors.onPrimary} /></View>}
            </View>
            {canChoose && (
              <View style={styles.avatarBadge} aria-hidden importantForAccessibility="no-hide-descendants">
                <Feather name="camera" size={17} color={colors.onPrimary} />
              </View>
            )}
          </Pressable>

          {canChoose
            ? <Text style={[styles.photoAction, { fontFamily: fonts.strong }]} aria-hidden importantForAccessibility="no">{action}</Text>
            : <Text style={[styles.helperCentered, { fontFamily: fonts.regular }]}>{c.nativePhotoHelp}</Text>}
          {canChoose && <Text style={[styles.helperCentered, { fontFamily: fonts.regular }]}>{c.localPhoto}</Text>}
        </View>
      </>}
      {error&&<Text testID="profile-photo-error" accessibilityRole="alert" accessibilityLiveRegion="polite"
        style={[styles.error,{fontFamily:fonts.regular}]}>{c.photoError}</Text>}
      {!source&&<View style={styles.detailsCard}>
        <SetupField id="profile-name" label={c.accountName} locale={locale} value={name}
          onChangeText={setName} autoComplete="name" placeholder={locale==='ta'?'உங்கள் பெயரை உள்ளிடவும்':locale==='hi'?'अपना नाम लिखें':'Enter your name'}/>
      </View>}
    </View>
  </AppBottomSheet>;
}
const createStyles=(colors: ThemeColors) => StyleSheet.create({
  avatar:{width:56,height:56,borderRadius:28,borderWidth:0,borderColor:colors.border,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center',overflow:'hidden',flexShrink:0},
  avatarLarge:{width:80,height:80,borderRadius:40},
  avatarImage:{width:'100%',height:'100%',borderRadius:999},
  initials:{...type.button,fontSize:19,lineHeight:25,color:colors.primary},
  largeInitials:{fontSize:29,lineHeight:36},
  person:{width:25,height:25,alignItems:'center',justifyContent:'flex-end',gap:2},
  personLarge:{transform:[{scale:1.6}]},
  personHead:{height:10,width:10,borderRadius:5,borderWidth:2,borderColor:colors.primary},
  personBody:{width:21,height:11,borderTopLeftRadius:12,borderTopRightRadius:12,borderWidth:2,borderBottomWidth:0,borderColor:colors.primary},
  form:{gap:space.md,paddingBottom:space.xs},
  photoCard:{
    alignItems:'center',
    gap:space.sm+2,
    paddingVertical:space.lg,
    paddingHorizontal:space.base,
    backgroundColor:colors.surface,
    borderWidth:1,
    borderColor:colors.border,
    borderRadius:radius.panel,
  },
  avatarButton:{position:'relative',borderRadius:999,padding:2},
  avatarPressed:{transform:[{scale:0.96}],opacity:0.9},
  avatarRing:{
    width:110,
    height:110,
    borderRadius:55,
    borderWidth:3,
    borderColor:colors.mango,
    alignItems:'center',
    justifyContent:'center',
    backgroundColor:colors.surface,
  },
  avatarBadge:{
    position:'absolute',
    right:0,
    bottom:0,
    width:36,
    height:36,
    borderRadius:18,
    backgroundColor:colors.primary,
    borderWidth:2,
    borderColor:colors.surface,
    alignItems:'center',
    justifyContent:'center',
  },
  avatarBusy:{position:'absolute',width:96,height:96,borderRadius:48,backgroundColor:appearanceColor(colors, '#14362499', 'scrim'),alignItems:'center',justifyContent:'center'},
  photoAction:{fontSize:15,lineHeight:22,color:colors.primary},
  cropEditor:{alignItems:"center",gap:space.md},
  cropToolbar:{width:'100%',maxWidth:320,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:space.base,paddingTop:space.xs,paddingBottom:space.xs},
  cropIconBtn:{width:52,height:52,borderRadius:26,alignItems:'center',justifyContent:'center'},
  cropCancelBtn:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border},
  cropRotateBtn:{backgroundColor:colors.primarySoft,borderWidth:1,borderColor:colors.border},
  cropConfirmBtn:{backgroundColor:colors.primary,borderWidth:1,borderColor:colors.primary},
  cropBtnPressed:{transform:[{scale:0.94}],opacity:0.9},
  detailsCard:{
    padding:space.base,
    backgroundColor:colors.surface,
    borderWidth:1,
    borderColor:colors.border,
    borderRadius:radius.panel,
  },
  helperCentered:{...type.caption,color:colors.secondary,textAlign:'center'},
  error:{...type.caption,color:colors.danger,paddingHorizontal:space.xs},
});
