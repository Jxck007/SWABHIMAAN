import assert from 'node:assert/strict';
import {test} from 'node:test';
import {splitMarketPhotoRows,restoreMarketPhotoRows} from '../src/market/market-photo-session.ts';
test('web Grower photos and Buyer bid photo bytes only reside in the session map',()=>{
 const photo='data:image/jpeg;base64,/9j/AA==';
 const rows=[{id:'listing',imageUrl:photo,imageUrls:[photo,'/src/assets/images/seed.jpg'],name:'Produce'},{id:'bid',image:{uri:photo},images:[{uri:photo},42],status:'accepted'},{id:'seed',imageUrl:'/src/assets/images/seed.jpg'}];
 const result=splitMarketPhotoRows(rows);
 assert(!JSON.stringify(result.metadata).includes('data:image'));
 assert.equal(result.metadata[2].imageUrl,rows[2].imageUrl);
 assert.deepEqual(restoreMarketPhotoRows(result.metadata,result.photos),rows);
 assert.deepEqual(restoreMarketPhotoRows(result.metadata,null),result.metadata);
});
test('unsafe data image payloads are not retained or rehydrated',()=>{
 const invalid='data:image/svg+xml,<svg/>';
 const {metadata,photos}=splitMarketPhotoRows([{id:'x',imageUrl:invalid,image:{uri:invalid}}]);
 assert.equal(metadata[0].imageUrl,'');assert.equal(metadata[0].image.uri,'');
 assert.equal(Object.keys(photos).length,0);
 assert.deepEqual(restoreMarketPhotoRows(metadata,{x:{imageUrl:invalid}}),metadata);
});
