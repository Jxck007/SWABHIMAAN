import assert from 'node:assert/strict';
import { test } from 'node:test';
import { displayTime,displayNotificationDetail,samplePhotoName,translator } from '../src/display-copy.ts';
test('localize only recognized timestamps, preserve unknown source text',()=>{
 assert.equal(displayTime('Today, 10:30 AM','ta'),'இன்று, 10:30 காலை');
 assert.equal(displayTime('2h ago','hi'),'2 घंटे पहले');
 assert.equal(displayTime('Just now','ta'),'இப்போது');
 assert.equal(displayTime('Unknown source time','hi'),'Unknown source time');
 assert(!displayTime('Dec 17, 2026','ta').includes('Dec'));
});
test('localize app notification units and state without altering user produce labels',()=>{
 const value='My kg box produce · 500 kg @ ₹28/kg accepted.';
 assert.equal(displayNotificationDetail(value,'ta'),'My kg box produce · 500 கிலோ @ ₹28/கிலோ ஏற்கப்பட்டது.');
 assert.equal(displayNotificationDetail('Sample · 3 box @ ₹100/box','hi'),'Sample · 3 बक्सा @ ₹100/बक्सा');
 assert.equal(displayNotificationDetail('Sample · Waiting on buyer response.','hi'),'Sample · खरीदार के जवाब का इंतज़ार।');
 assert.equal(displayNotificationDetail('Sample · custom box note','hi'),'Sample · custom box note');
});
test('sample photo names are local UI copy, unknown listing names stay unchanged',()=>{
 assert.equal(samplePhotoName('Shimla Apples',translator('ta')),'சிம்லா ஆப்பிள்');
 assert.equal(samplePhotoName('user entered name',translator('hi')),'user entered name');
});
