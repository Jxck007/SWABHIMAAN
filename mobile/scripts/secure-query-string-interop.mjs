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
