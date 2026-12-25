import assert from 'node:assert/strict';
import {test} from 'node:test';
import {galleryIndex,gallerySwipeDirection} from '../src/market/gallery-navigation.ts';
test('deliberate horizontal swipe navigates, vertical and small motions do not',()=>{
 assert.equal(gallerySwipeDirection(-80,12),1);
 assert.equal(gallerySwipeDirection(80,-12),-1);
 assert.equal(gallerySwipeDirection(10,0),0);
 assert.equal(gallerySwipeDirection(42,70),0);
 assert.equal(gallerySwipeDirection(42,40),0);
});
test('gallery wraps left and right, clamps when images disappear and handles no alternate',()=>{
 assert.equal(galleryIndex(0,2,-1),1);
 assert.equal(galleryIndex(1,2,1),0);
 assert.equal(galleryIndex(2,2,-1),0);
 assert.equal(galleryIndex(0,1,1),0);
 assert.equal(galleryIndex(0,0,-1),0);
});
