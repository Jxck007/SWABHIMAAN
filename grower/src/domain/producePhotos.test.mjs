import assert from 'node:assert/strict';
import {test} from 'node:test';
import {detectProduceImageType,fitProducePhoto,produceCropRect,MAX_ENCODED_BYTES,MAX_PRODUCE_PHOTOS} from './producePhotos.ts';
test('raster signatures permit JPEG/PNG/WebP only',()=>{
 assert.equal(detectProduceImageType(Uint8Array.of(255,216,255)),'image/jpeg');
 assert.equal(detectProduceImageType(Uint8Array.of(137,80,78,71,13,10,26,10)),'image/png');
 assert.equal(detectProduceImageType(new TextEncoder().encode('RIFF0000WEBP')),'image/webp');
 assert.equal(detectProduceImageType(new TextEncoder().encode('<svg/>')),null);
});
test('aspect ratio and local size limits remain bounded',()=>{
 assert.deepEqual(fitProducePhoto(1200,2400),{width:640,height:1280});
 assert.deepEqual(fitProducePhoto(1024,512),{width:1024,height:512});
 assert.throws(()=>fitProducePhoto(10000,10000));
 assert.equal(MAX_ENCODED_BYTES,262144);assert.equal(MAX_PRODUCE_PHOTOS,3);
});

import {splitProducePhotoState,restoreProducePhotoState} from './producePhotoSession.ts';
test('hosted review keeps personal JPEGs out of durable inventory, bid and order records',()=>{
 const jpeg='data:image/jpeg;base64,/9j/AA==',jpeg2='data:image/jpeg;base64,/9j/BA==';
 const state={listings:[{id:'real',name:'Actual produce',imageUrl:jpeg,imageUrls:[jpeg,jpeg2]},{id:'seed',imageUrl:'/assets/seed.jpg',imageUrls:['/assets/seed.jpg']}],bids:[{id:'bid',imageUrls:[jpeg]}],orders:[{id:'order',imageUrls:[jpeg2]}]};
 const {metadata,photos}=splitProducePhotoState(state);
 assert(!JSON.stringify(metadata).includes('data:image'));
 assert.equal(metadata.listings[0].name,'Actual produce');assert.equal(metadata.listings[1].imageUrl,'/assets/seed.jpg');
 assert.deepEqual(restoreProducePhotoState(metadata,photos),state);
 assert.equal(restoreProducePhotoState(metadata,null).listings[0].imageUrl,'');
 const invalid={listings:{real:{imageUrl:'https://outside.invalid/track.jpg',imageUrls:['data:image/svg+xml,abc']}}};
 assert.equal(restoreProducePhotoState(metadata,invalid).listings[0].imageUrl,'');
});

test('square crop pans across real source pixels and zoom changes the crop without out-of-bounds coordinates',()=>{
 assert.deepEqual(produceCropRect(1200,600,1,50,50),{sx:300,sy:0,side:600});
 assert.deepEqual(produceCropRect(1200,600,2,100,0),{sx:900,sy:0,side:300});
 assert.deepEqual(produceCropRect(600,1200,3,0,100),{sx:0,sy:1000,side:200});
 assert.throws(()=>produceCropRect(1200,600,NaN,50,50));
});
