import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseSavedLotIds,toggleSavedLotId} from '../src/market/saved-lots.ts';
test('saved public lot IDs deduplicate and toggle without changing lot data or accepting malformed records',()=>{
 const old=['lot-a'];
 const next=toggleSavedLotId(old,'lot-b');assert.deepEqual(old,['lot-a']);assert.deepEqual(next,['lot-a','lot-b']);
 assert.deepEqual(toggleSavedLotId(next,'lot-a'),['lot-b']);
 assert.deepEqual(parseSavedLotIds(JSON.stringify(['lot-a','lot-a',1,{},'',null,'x'.repeat(181)])),['lot-a']);
 assert.deepEqual(parseSavedLotIds('invalid'),[]);assert.deepEqual(parseSavedLotIds('{"lot":"lot-a"}'),[]);
 const many=Array.from({length:201},(_,i)=>'lot-'+i);
 const limited=parseSavedLotIds(JSON.stringify(many));assert.equal(limited.length,200);
 assert.equal(toggleSavedLotId(limited,'new'),limited);
});
