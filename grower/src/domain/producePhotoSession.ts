import type { AppState } from '../types';
import { MAX_ENCODED_BYTES } from './producePhotos.ts';

/** The hosted review must not retain real produce photos in durable storage.
 * Keep the bounded, re-encoded JPEG in a tab-session map by record ID; stock,
 * bid and order metadata and existing bundled fixtures keep their prior state.
 */
type Photos={imageUrl?:string;imageUrls?:string[]};
type SessionPhotos=Record<'listings'|'bids'|'orders',Record<string,Photos>>;
const emptyPhotos=():SessionPhotos=>({listings:Object.create(null),bids:Object.create(null),orders:Object.create(null)});
const isDataImage=(value:unknown):value is string=>typeof value==='string'&&/^data:/i.test(value);
const isPrepared=(value:unknown):value is string=>typeof value==='string'&&value.length<=Math.ceil(MAX_ENCODED_BYTES/3)*4+32&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
export function splitProducePhotoState(state:AppState):{metadata:AppState;photos:SessionPhotos}{
  const photos=emptyPhotos();
  function split<T extends Photos&{id:string}>(rows:T[],key:keyof SessionPhotos):T[]{
    return rows.map(row=>{
      const imageUrl=isPrepared(row.imageUrl)?row.imageUrl:undefined;
      const imageUrls=row.imageUrls?.some(isPrepared)?row.imageUrls.filter(isPrepared).slice(0,3):undefined;
      if(imageUrl||imageUrls)photos[key][row.id]={imageUrl,imageUrls};
      return {...row,...('imageUrl' in row?{imageUrl:isDataImage(row.imageUrl)?'':row.imageUrl}:{}),...(row.imageUrls?{imageUrls:row.imageUrls.filter(value=>!isDataImage(value))}:{})};
    });
  }
  return {metadata:{...state,listings:split(state.listings,'listings'),bids:split(state.bids,'bids'),orders:split(state.orders,'orders')},photos};
}
export function restoreProducePhotoState(state:AppState,photos:unknown):AppState{
  if(!photos||typeof photos!=='object')return state;
  const input=photos as Partial<SessionPhotos>;
  function restore<T extends Photos&{id:string}>(rows:T[],key:keyof SessionPhotos):T[]{
    return rows.map(row=>{
      const section=input[key];
      if(!section||typeof section!=='object'||!Object.prototype.hasOwnProperty.call(section,row.id))return row;
      const photo=section[row.id];
      if(!photo||typeof photo!=='object')return row;
      const imageUrl=isPrepared(photo.imageUrl)?photo.imageUrl:undefined;
      const imageUrls=Array.isArray(photo.imageUrls)?photo.imageUrls.filter(isPrepared).slice(0,3):undefined;
      return {...row,...(imageUrl&&'imageUrl' in row?{imageUrl}:{}),...(imageUrls?.length?{imageUrls}:{})};
    });
  }
  return {...state,listings:restore(state.listings,'listings'),bids:restore(state.bids,'bids'),orders:restore(state.orders,'orders')};
}
