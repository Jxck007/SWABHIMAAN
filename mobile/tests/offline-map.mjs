import assert from 'node:assert/strict';
import {test} from 'node:test';
import {searchOfflinePlaces,normalizeOfflineCamera} from '../src/setup/BusinessMap-offline.ts';
import {land,towns} from '../src/setup/BusinessMap-offline-data.ts';
test('pinned public region data includes Chennai and exact city/state only',()=>{
  assert.equal(towns.length,71);
  assert(land.every(polygon=>polygon.length>3));
  const [chennai]=searchOfflinePlaces('Chennai','en');
  assert.equal(chennai.longitude,80.2781); assert.equal(chennai.latitude,13.0919);
  assert.deepEqual(chennai.fields,{line:'',city:'Chennai',state:'Tamil Nadu',postcode:''});
  assert.equal(chennai.postcode,undefined);
  assert.equal(searchOfflinePlaces('சென்னை','ta')[0].label,'சென்னை');
  assert.equal(searchOfflinePlaces('चेन्नई','hi')[0].label,'चेन्नई');
  assert.equal(searchOfflinePlaces('Madras','en')[0].label,'Chennai');
});
test('unknown streets/PINs cannot fabricate a location; pin range and zoom remain bounded',()=>{
  assert.deepEqual(searchOfflinePlaces('600000','en'),[]);
  assert.deepEqual(searchOfflinePlaces('Not A Real Market Road','en'),[]);
  assert.deepEqual(normalizeOfflineCamera({x:120,y:0,zoom:18}),{x:98,y:6,zoom:8});
  assert.deepEqual(normalizeOfflineCamera({x:0,y:45,zoom:1}),{x:67,y:38,zoom:4.5});
});
