import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, realpath, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Expo Router SDK 54 still calls the default CJS require of query-string 7.x.
// Its vulnerable decoder was replaced with the upstream fixed ESM release.
// Adapt only that exact import; never apply a partial or guessed patch.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(resolve(root, 'package.json'));
const queryPath = await realpath(require.resolve('query-string'));
const decoderPath = await realpath(require.resolve('decode-uri-component', { paths: [dirname(queryPath)] }));
for (const name of [queryPath, decoderPath]) {
  assert(name.startsWith(resolve(root, 'node_modules') + sep), 'Refuse to modify shared/global dependency state');
}
const queryManifest = JSON.parse(await readFile(resolve(dirname(queryPath), 'package.json'), 'utf8'));
const decoderManifest = JSON.parse(await readFile(resolve(dirname(decoderPath), 'package.json'), 'utf8'));
assert.equal(queryManifest.version, '7.1.3', 'Update the compatibility patch after an upstream package upgrade');
assert.equal(decoderManifest.version, '0.5.1', 'Expected the fixed decoder');
const original = "const decodeComponent = require('decode-uri-component');";
const replacement = "const decoderModule = require('decode-uri-component');\nconst decodeComponent = typeof decoderModule === 'function' ? decoderModule : decoderModule.default;";
const source = await readFile(queryPath, 'utf8');
const sha = value => createHash('sha256').update(value).digest('hex');
const originalSha = 'caa3f2c8b45dfe1e91db22ae10743af68de8d96f26515132bb52485ec0f037fa';
if (source.includes(replacement)) {
  assert.equal(sha(source.replace(replacement, original)), originalSha, 'Installed patch does not match the pinned upstream source');
} else {
  assert.equal(sha(source), originalSha, 'Unexpected upstream query-string bytes; stop rather than patch unknown code');
  assert.equal(source.split(original).length, 2, 'Expected exactly one decoder import');
  await writeFile(queryPath, source.replace(original, replacement));
}
const query = require('query-string');
assert.equal(query.parse('x=hello%20world').x, 'hello world');
assert.equal(query.parse('x=' + encodeURIComponent('தமிழ்')).x, 'தமிழ்');
assert.equal(typeof query.parse('x=%E0%A4%A').x, 'string');
console.log('Verified Expo Router query-string compatibility with patched decoder 0.5.1');

// Metro 0.83.3 passed a path string to image-size 1.x for non-ZIP assets.
// The patched 2.x API takes bytes only. Keep Metro's existing synchronous
// file-read path for every asset rather than introducing a secondary parser.
const metroAssets = await realpath(resolve(root, 'node_modules/metro/src/Assets.js'));
const metroRoot = dirname(dirname(metroAssets));
const metroManifest = JSON.parse(await readFile(resolve(metroRoot, 'package.json'), 'utf8'));
assert(metroAssets.startsWith(resolve(root, 'node_modules') + sep), 'Refuse shared Metro state');
assert.equal(metroManifest.version, '0.83.3', 'Reevaluate Metro compatibility after upgrade');
const detectorManifest = JSON.parse(await readFile(resolve(root, 'node_modules/image-size/package.json'), 'utf8'));
assert.equal(detectorManifest.version, '2.0.3');
const oldRead = '  const isImageInput = assetInfo.files[0].includes(".zip/")\n    ? _fs.default.readFileSync(assetInfo.files[0])\n    : assetInfo.files[0];';
const newRead = '  const isImageInput = isImage ? _fs.default.readFileSync(assetInfo.files[0]) : null;';
const metroSource = await readFile(metroAssets, 'utf8');
const oldMetroSha = 'bb3f83881e8f3d765c8b9c1bf1de0e4f6ae5143e7eebf6f58a1df52fa6e793ec';
if (metroSource.includes(newRead)) {
  assert.equal(sha(metroSource.replace(newRead, oldRead)), oldMetroSha, 'Installed Metro compatibility patch differs');
} else {
  assert.equal(sha(metroSource), oldMetroSha, 'Unexpected Metro source bytes');
  assert.equal(metroSource.split(oldRead).length, 2, 'Expected exactly one Metro asset read block');
  await writeFile(metroAssets, metroSource.replace(oldRead, newRead));
}
console.log('Verified Metro image asset compatibility with patched byte-only image-size 2.0.3');

// Expo CLI 54's prebuild calls the removed tar 7 stream-extractor API.
// Tar 8 consumes an input stream/async iterable and invokes onEntry. Preserve
// the same streaming checksum, filtered entry selection and filename resolver.
const expoCliRoot = resolve(root, 'node_modules/@expo/cli');
const expoNpmPath = await realpath(resolve(expoCliRoot,'build/src/utils/npm.js'));
const expoCliVersion = JSON.parse(await readFile(resolve(expoCliRoot,'package.json'),'utf8')).version;
const tarPath = await realpath(require.resolve('tar', {paths:[dirname(expoNpmPath)]}));
assert(expoNpmPath.startsWith(resolve(root,'node_modules')+sep) && tarPath.startsWith(resolve(root,'node_modules')+sep), 'Refuse shared Expo/tar state');
assert.equal(expoCliVersion,'54.0.28','Reevaluate native template extraction shim after Expo upgrade');
assert.equal(JSON.parse(await readFile(resolve(root,'node_modules/tar/package.json'),'utf8')).version,'8.0.2');
const oldExtract = `    const transformStream = new (_stream()).PassThrough();
    transformStream.on('data', (chunk)=>{
        hash.update(chunk);
    });
    await pipeline(stream, transformStream, (0, _tar().extract)({
        cwd,
        filter,
        onentry: (0, _createFileTransform.createEntryResolver)(name),
        strip: strip ?? 1
    }, fileList));`;
const newExtract = `    async function* hashedInput() {
        for await (const chunk of stream) {
            hash.update(chunk);
            yield chunk;
        }
    }
    await (0, _tar().extract)({
        input: hashedInput(),
        cwd,
        filter,
        onEntry: (0, _createFileTransform.createEntryResolver)(name),
        strip: strip ?? 1
    }, fileList);`;
const expoSource = await readFile(expoNpmPath,'utf8');
const oldExpoSha = '2d2e70e60b45b7a6f5e5ca8b950a7daa40ca2004632bedf77f1f78323d84ebc7';
if (expoSource.includes(newExtract)) {
  assert.equal(sha(expoSource.replace(newExtract,oldExtract)),oldExpoSha,'Installed Expo extraction shim differs');
} else {
  assert.equal(sha(expoSource),oldExpoSha,'Unexpected Expo CLI source');
  assert.equal(expoSource.split(oldExtract).length,2,'Expected one Expo template extraction block');
  await writeFile(expoNpmPath,expoSource.replace(oldExtract,newExtract));
}
console.log('Verified Expo CLI tar 8 native template extraction compatibility');
