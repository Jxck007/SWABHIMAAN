import test from 'node:test';
import assert from 'node:assert/strict';
import {readReviewSession,rememberReviewSession,clearReviewSession,reviewSessionKey} from '../src/auth/review-session.ts';
function storage(){const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k),values};}
test('public review session contains only one synthetic marker, survives tab navigation and clears on sign out',()=>{
 const s=storage(); assert.equal(readReviewSession(true,s),false);
 rememberReviewSession(true,s,'+919000000005'); assert.equal(readReviewSession(true,s),true);
 assert.equal(s.values.size,1); assert.equal(s.values.get(reviewSessionKey),'synthetic-review-v1');
 clearReviewSession(true,s); assert.equal(readReviewSession(true,s),false);
});
test('production disabled and non-fixture phones cannot write or read review session',()=>{
 const s=storage(); rememberReviewSession(false,s,'+919000000005');rememberReviewSession(true,s,'+919123456789');assert.equal(s.values.size,0);
 s.setItem(reviewSessionKey,'synthetic-review-v1');assert.equal(readReviewSession(false,s),false);
 const unavailable={getItem(){throw Error('storage blocked')},setItem(){throw Error('storage blocked')},removeItem(){throw Error('storage blocked')}};
 assert.equal(readReviewSession(true,unavailable),false);assert.doesNotThrow(()=>rememberReviewSession(true,unavailable,'+919000000005'));
});
