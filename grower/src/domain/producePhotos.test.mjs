import assert from 'node:assert/strict';
import {test} from 'node:test';
import {detectProduceImageType,fitProducePhoto,MAX_ENCODED_BYTES,MAX_PRODUCE_PHOTOS} from './producePhotos.ts';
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
