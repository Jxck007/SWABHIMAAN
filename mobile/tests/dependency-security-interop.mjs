import assert from 'node:assert/strict';
import { readFile, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const mobile = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(resolve(mobile, 'package.json'));
const packageVersion = async name => JSON.parse(await readFile(resolve(mobile,'node_modules',name,'package.json'), 'utf8')).version;
for (const [name, version] of Object.entries({
  'maplibre-gl':'5.24.1', 'decode-uri-component':'0.5.1', 'image-size':'2.0.3', 'postcss':'8.5.18', 'tar':'8.0.2',
})) assert.equal(await packageVersion(name),version,name + ' patched pin not installed');
// Native WebView must not retain a vulnerable CDN version or stale SRI.
const nativeMap=await readFile(resolve(mobile,'src/setup/BusinessMapSurface.tsx'),'utf8');
for (const [kind,ext] of [['JS','js'],['CSS','css']]) {
  const asset='maplibre-gl.'+ext;
  const digest=createHash('sha384').update(await readFile(resolve(mobile,'node_modules/maplibre-gl/dist',asset))).digest('base64');
  assert.ok(nativeMap.includes('maplibre-gl@5.24.1/dist/'+asset),'native MapLibre CDN release diverged');
  assert.ok(nativeMap.includes("const "+kind+"_INTEGRITY = 'sha384-"+digest+"'"),'native MapLibre SRI diverged');
}
const query = require('query-string');
assert.equal(query.parse('label=' + encodeURIComponent('தமிழ் हिंदी')).label,'தமிழ் हिंदी');
assert.equal(query.parse(query.stringify({ name:'fresh produce' })).name,'fresh produce');
assert.equal(typeof query.parse('x=%E0%A4%A').x,'string');
// Metro image metadata uses the default image-size callable; check a real approved asset.
const imageModule = require('image-size');
const imageSize = typeof imageModule === 'function' ? imageModule : imageModule.default || imageModule.imageSize;
assert.equal(typeof imageSize,'function');
const dims=imageSize(await readFile(resolve(mobile,'assets/mascot-fallback.png')));
assert.equal(dims.width,512);assert.equal(dims.height,512);
const metroAssets=require(resolve(mobile,'node_modules/metro/src/Assets.js'));
const metroAsset=await metroAssets.getAssetData(resolve(mobile,'assets/mascot-fallback.png'),'assets/mascot-fallback.png',[],'web','/assets');
assert.equal(metroAsset.width,512);assert.equal(metroAsset.height,512);
const expoRouterAsset=await metroAssets.getAssetData(resolve(mobile,'node_modules/expo-router/assets/file.png'),'node_modules/expo-router/assets/file.png',[],'web','/assets');
assert.ok(expoRouterAsset.width>0 && expoRouterAsset.height>0, 'Expo Router actual PNG metadata failed');
const postcss = require('postcss');
assert.equal(postcss.parse('.produce{display:grid}').first.selector,'.produce');
const tar=require('tar');
assert.equal(typeof tar.create,'function');assert.equal(typeof tar.extract,'function');assert.equal(typeof tar.x,'function');
const dir=await mkdtemp(resolve(tmpdir(),'swab-dependency-'));
try{
  await mkdir(resolve(dir,'restore'));await writeFile(resolve(dir,'sample.txt'),'fixture-only');
  await tar.create({cwd:dir,file:resolve(dir,'test.tar')},['sample.txt']);
  await tar.extract({cwd:resolve(dir,'restore'),file:resolve(dir,'test.tar')});
  assert.equal(await readFile(resolve(dir,'restore','sample.txt'),'utf8'),'fixture-only');
}finally{await rm(dir,{recursive:true,force:true});}
console.log('PASS patched dependency identity, Intl URL decoding, real image metadata, CSS parser and tar local round trip');
