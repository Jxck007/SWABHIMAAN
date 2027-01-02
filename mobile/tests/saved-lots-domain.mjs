import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseSavedEntries,parseSavedLotIds,restoreSavedEntries,toggleSavedEntry,toggleSavedLotId} from '../src/market/saved-lots.ts';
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
test('the dated list carries older IDs over undated, and removals can be put back in place',()=>{
 const carried=parseSavedEntries(null,JSON.stringify(['lot-a','lot-b']));
 assert.deepEqual(carried,[{id:'lot-a',savedAt:null},{id:'lot-b',savedAt:null}]);
 const added=toggleSavedEntry(carried,'lot-c',5);assert.deepEqual(added.at(-1),{id:'lot-c',savedAt:5});
 assert.deepEqual(parseSavedEntries(JSON.stringify([...added,added[0],{id:''},7]),'["ignored"]'),added);
 assert.deepEqual(restoreSavedEntries([added[1]],[{entry:added[2],index:2},{entry:added[0],index:0}]),added);
 assert.deepEqual(restoreSavedEntries(added,[{entry:added[0],index:0}]),added,'no duplicates');
});
