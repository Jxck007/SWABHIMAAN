import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { PrimaryButton } from '../ui/PrimaryButton';
import { LoadingMotion } from '../ui/LoadingMotion';
import { SetupField } from '../setup/SetupField';
import { colors, radius, space, type } from '../ui/tokens';
import { avatarAccept, loadAvatar, drawAvatar, encodeAvatar, defaultAvatarCrop, sampleAvatar, type AvatarCrop } from './profile-photo';
import { profileCopy } from './copy';

const orchardSample=require('../../assets/market/shimla_apples.jpg');
export function AccountAvatar({name,photo,locale,large=false}:{name:string;photo?:string;locale:Locale;large?:boolean}){
  const initials=name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toLocaleUpperCase();
  return <View aria-hidden style={[styles.avatar,large&&styles.avatarLarge]}>
    {photo?<Image testID={large?'profile-photo-preview':'profile-avatar-photo'}
      source={photo===sampleAvatar?orchardSample:{uri:photo}} accessible={false}
      style={styles.avatarImage} resizeMode="cover"/>:initials?
      <Text style={[styles.initials,{fontFamily:languageFonts(locale).strong},large&&styles.largeInitials]}>{initials}</Text>:
      <View style={[styles.person,large&&styles.personLarge]}>
        <View style={styles.personHead}/><View style={styles.personBody}/>
      </View>}
  </View>;
}

export function EditProfileSheet({locale,accountName,accountPhoto,onSave,onClose}:{
  locale:Locale;accountName:string;accountPhoto?:string;
  onSave:(name:string,photo:string|null)=>void;onClose:()=>void;
}){
  const c=profileCopy[locale], fonts=languageFonts(locale);
  const [name,setName]=useState(accountName);
  const [photo,setPhoto]=useState(accountPhoto);
  const [busy,setBusy]=useState(false),[error,setError]=useState(false);
  const [choosing,setChoosing]=useState(false);
  const [source,setSource]=useState<HTMLImageElement|null>(null);
  const [crop,setCrop]=useState<AvatarCrop>(defaultAvatarCrop);
  const input=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null),canvas=useRef<HTMLCanvasElement>(null),attempt=useRef(0);
  const canChoose=Platform.OS==='web';
  const canCamera=canChoose&&typeof navigator!=='undefined'&&(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Mac/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1));
  useEffect(()=>()=>{attempt.current++;},[]);
  useEffect(()=>{if(source&&canvas.current)drawAvatar(canvas.current,source,crop);},[source,crop]);
  const dirty=name.trim()!==accountName.trim()||photo!==accountPhoto;
  const valid=!!name.trim()||name.trim()===accountName.trim();
  const pick=async(file?:File)=>{
    if(!file)return;
    const id=++attempt.current;
    setBusy(true);setError(false);
    try{
      const image=await loadAvatar(file);
      if(attempt.current===id){setSource(image);setCrop(defaultAvatarCrop);setChoosing(false);}
    }catch{if(attempt.current===id){setError(true);}}
    finally{if(attempt.current===id)setBusy(false);}
  };
  const cancelCrop=()=>{setSource(null);setCrop(defaultAvatarCrop);setError(false);};
  const commitCrop=()=>{if(!source)return;try{setPhoto(encodeAvatar(source,crop));cancelCrop();}catch{setError(true);}};
  const remove=()=>{attempt.current++;setBusy(false);setError(false);setPhoto(undefined);setChoosing(false);cancelCrop();};
  const action=photo?c.changePhoto:c.addPhoto;
  const fileChange=(event:React.ChangeEvent<HTMLInputElement>)=>{
    const file=event.currentTarget.files?.[0];event.currentTarget.value='';void pick(file);
  };
  const choose=()=>{setError(false);setChoosing(value=>!value);};
  const drag=useRef<{x:number;y:number;start:AvatarCrop}|null>(null);
  const slider=(key:'zoom'|'x'|'y',label:string,min:number,max:number,step:number)=><label style={{display:'flex',alignItems:'center',gap:12,minHeight:44,fontFamily:fonts.regular,color:colors.text,fontSize:13}}>
    <span style={{width:'40%',flexShrink:0}}>{label}</span><input data-testid={'profile-crop-'+key} type="range" min={min} max={max} step={step} value={crop[key]}
    aria-label={label} style={{flex:1,minWidth:0,accentColor:colors.primary,height:40}} onChange={event=>{const value=Number(event.currentTarget.value);setCrop(current=>({...current,[key]:value}));}}/>
  </label>;
  return <AppBottomSheet locale={locale} title={source?c.cropPhoto:c.edit} closeLabel={c.cancel} lockPassiveDismiss={dirty||busy||!!source} onClose={source?cancelCrop:onClose}
    footer={<PrimaryButton testID={source?'profile-apply-crop':'profile-save-edits'} label={source?c.usePhoto:c.save} onPress={source?commitCrop:()=>onSave(name,photo??null)}
      disabled={busy||(!source&&(!valid||!dirty))} labelFontFamily={fonts.strong} accessibilityLanguage={locale}/>}>
    <View style={styles.form}>
      {canChoose&&<input ref={input} data-testid="profile-photo-input" type="file" accept={avatarAccept} tabIndex={-1} style={{display:'none'}} onChange={fileChange}/>}
      {canCamera&&<input ref={camera} data-testid="profile-camera-input" type="file" accept="image/*" capture="user" tabIndex={-1} style={{display:'none'}} onChange={fileChange}/>}
      {source&&canChoose?<View style={styles.cropEditor}>
        <canvas ref={canvas} data-testid="profile-crop-preview" role="img" aria-label={c.cropPhoto}
          style={{display:'block',width:'min(100%, 256px)',aspectRatio:1,height:'auto',borderRadius:12,touchAction:'none',cursor:'grab',border:'1px solid '+colors.border}}
          onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);drag.current={x:event.clientX,y:event.clientY,start:crop};}}
          onPointerMove={event=>{const origin=drag.current;if(!origin)return;const width=event.currentTarget.clientWidth||1;const bound=(v:number)=>Math.max(0,Math.min(1,v));setCrop(current=>({...current,x:bound(origin.start.x+(origin.x-event.clientX)/width),y:bound(origin.start.y+(origin.y-event.clientY)/width)}));}}
          onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}/>
        <View style={{width:'100%'}}>
          {slider('zoom',c.cropZoom,1,3,.05)}
          {slider('x',c.cropHorizontal,0,1,.01)}
          {slider('y',c.cropVertical,0,1,.01)}
        </View>
      </View>:<>
        <Text style={[styles.label,{fontFamily:fonts.strong}]}>{c.photo}</Text>
        <View style={styles.photoRow}>
          {canChoose?<Pressable testID="profile-choose-photo" accessibilityRole="button" accessibilityLabel={action} disabled={busy} accessibilityState={{disabled:busy,busy,expanded:choosing}} onPress={choose}
            style={({pressed})=>[styles.photoAction,pressed&&styles.pressed]}>
            <View style={styles.avatarWrap}><AccountAvatar name={name} photo={photo} locale={locale} large/></View>
            <Image source={require('../../assets/profile/edit-pencil.png')} accessible={false} aria-hidden style={styles.icon}/>
            <View style={{flexDirection:'row',alignItems:'center',gap:space.xs}}>{busy&&<LoadingMotion variant="bouncy" size={24}/>}<Text style={[styles.actionText,{fontFamily:fonts.strong}]}>{busy?c.photoLoading:action}</Text></View>
          </Pressable>:<View style={styles.photoAction}><AccountAvatar name={name} photo={photo} locale={locale} large/><Text style={[styles.helper,{fontFamily:fonts.regular}]}>{c.nativePhotoHelp}</Text></View>}
          {!!photo&&<Pressable testID="profile-remove-photo" accessibilityRole="button" accessibilityLabel={c.removePhoto}
            onPress={remove} style={({pressed})=>[styles.removeAction,pressed&&styles.pressed]}>
            <View style={styles.crossBadge}><Text aria-hidden style={styles.removeText}>×</Text></View>
          </Pressable>}
        </View>
        {choosing&&canChoose&&<View style={styles.sourceOptions}>
          <Pressable testID="profile-photo-files" accessibilityRole="button" accessibilityLabel={c.chooseFiles} disabled={busy} onPress={()=>input.current?.click()}
            style={({pressed})=>[styles.sourceRow,pressed&&styles.pressed]}><Text style={[styles.actionText,{fontFamily:fonts.strong}]}>{c.chooseFiles}</Text></Pressable>
          {canCamera&&<Pressable testID="profile-photo-camera" accessibilityRole="button" accessibilityLabel={c.takePhoto} disabled={busy} onPress={()=>camera.current?.click()}
            style={({pressed})=>[styles.sourceRow,pressed&&styles.pressed]}><Text style={[styles.actionText,{fontFamily:fonts.strong}]}>{c.takePhoto}</Text></Pressable>}
        </View>}
        {canChoose&&<Text style={[styles.helper,{fontFamily:fonts.regular}]}>{c.localPhoto}</Text>}
      </>}
      {error&&<Text testID="profile-photo-error" accessibilityRole="alert" accessibilityLiveRegion="polite"
        style={[styles.error,{fontFamily:fonts.regular}]}>{c.photoError}</Text>}
      {!source&&<SetupField id="profile-name" label={c.accountName} locale={locale} value={name}
        onChangeText={setName} autoComplete="name"/>}
    </View>
  </AppBottomSheet>;
}
const styles=StyleSheet.create({
  avatar:{width:48,height:48,borderRadius:24,borderWidth:1,borderColor:colors.border,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center',overflow:'hidden',flexShrink:0},
  avatarLarge:{width:80,height:80,borderRadius:40},
  avatarImage:{width:'100%',height:'100%',borderRadius:999},
  initials:{...type.button,fontSize:19,lineHeight:25,color:colors.primary},
  largeInitials:{fontSize:29,lineHeight:36},
  person:{width:25,height:25,alignItems:'center',justifyContent:'flex-end',gap:2},
  personLarge:{transform:[{scale:1.6}]},
  personHead:{height:9,width:9,borderRadius:5,backgroundColor:colors.primary},
  personBody:{width:21,height:11,borderTopLeftRadius:12,borderTopRightRadius:12,borderBottomLeftRadius:4,borderBottomRightRadius:4,backgroundColor:colors.primary},
  form:{gap:space.sm},label:{...type.button,color:colors.text},
  avatarWrap:{position:"relative",width:88,height:88,justifyContent:"center"},cropEditor:{alignItems:"center",gap:space.sm},sourceOptions:{borderWidth:1,borderColor:colors.border,borderRadius:radius.control,overflow:"hidden"},sourceRow:{minHeight:48,paddingHorizontal:space.base,justifyContent:"center"},photoRow:{position:"relative",flexDirection:'row',alignItems:'center',gap:space.md},

  photoAction:{minHeight:48,flex:1,borderRadius:radius.control,paddingVertical:space.xs,paddingHorizontal:0,flexDirection:'row',alignItems:'center',gap:space.sm},
  icon:{width:18,height:18,tintColor:colors.primary,flexShrink:0},
  actionText:{...type.body,color:colors.primary,flexShrink:1},
  removeAction:{position:"absolute",top:-4,left:52,width:48,height:48,justifyContent:"center",alignItems:"center",borderRadius:24},crossBadge:{width:28,height:28,borderRadius:14,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,alignItems:"center",justifyContent:"center"},
  removeText:{fontSize:23,lineHeight:25,color:colors.danger},
  pressed:{backgroundColor:colors.primarySoft},helper:{...type.caption,color:colors.secondary,marginBottom:space.sm},error:{...type.caption,color:colors.danger},
});
