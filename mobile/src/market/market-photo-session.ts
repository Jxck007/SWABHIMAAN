/** User-selected raster photo bytes in the browser stay in the tab session.
 * Durable listing and bid snapshots retain only their business data and bundled artwork. */
type PhotoRow={id?:unknown;imageUrl?:unknown;imageUrls?:unknown;image?:unknown;images?:unknown};
type PhotoFields=Partial<Record<'imageUrl'|'imageUrls'|'image'|'images',unknown>>;
const keys=['imageUrl','imageUrls','image','images'] as const;
function uri(value:unknown):unknown{return typeof value==='string'?value:value&&typeof value==='object'&&'uri' in value?(value as {uri:unknown}).uri:undefined;}
const isData=(value:unknown)=>{const source=uri(value);return typeof source==='string'&&/^data:/i.test(source);};
const isPrepared=(value:unknown)=>{const source=uri(value);return typeof source==='string'&&source.length<=349568&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(source);};
export function splitMarketPhotoRows<T>(rows:T[]){
 const photos:Record<string,PhotoFields>=Object.create(null);
 const metadata=rows.map(value=>{
  if(!value||typeof value!=='object')return value;
  const row=value as PhotoRow, result={...row};const fields:PhotoFields={};
  for(const key of keys){
   const field=row[key];
   if(Array.isArray(field)&&field.some(isData)){const cleaned=field.filter(x=>!isData(x));result[key]=cleaned;const safe=field.filter(x=>!isData(x)||isPrepared(x));if(safe.some(isPrepared))fields[key]=safe;}
   else if(isData(field)){result[key]=typeof field==='string'?'':{uri:''};if(isPrepared(field))fields[key]=field;}
  }
  if(typeof row.id==='string'&&Object.keys(fields).length)photos[row.id]=fields;
  return result as T;
 });
 return {metadata,photos};
}
export function restoreMarketPhotoRows<T>(rows:T[],input:unknown):T[]{
 if(!input||typeof input!=='object')return rows;
 const photos=input as Record<string,PhotoFields>;
 return rows.map(value=>{
  if(!value||typeof value!=='object')return value;
  const row=value as PhotoRow;if(typeof row.id!=='string'||!Object.prototype.hasOwnProperty.call(photos,row.id))return value;
  const fields=photos[row.id];if(!fields||typeof fields!=='object')return value;
  const result={...row};
  for(const key of keys){
   const field=fields[key];
   if(Array.isArray(field)&&field.some(isPrepared))result[key]=field.filter(x=>!isData(x)||isPrepared(x)).slice(0,3);
   else if(isPrepared(field))result[key]=field;
  }
  return result as T;
 });
}
