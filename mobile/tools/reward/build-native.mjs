import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// Vite is only used for producing this offline WebView artifact, not by Expo at runtime.
const resolveModule = createRequire(import.meta.url);
const vite = await import(pathToFileURL(process.env.REWARD_VITE ?? resolveModule.resolve('vite')).href);
const result=await vite.build({
  configFile:false,logLevel:'warn',esbuild:{jsx:'automatic'},define:{'process.env.NODE_ENV':JSON.stringify('production')},
  build:{write:false,minify:true,target:'es2020',lib:{
    entry:resolve('tools/reward/native-entry.tsx'),name:'SwabhimaanReward',formats:['iife'],
  }},
});
const script=(Array.isArray(result)?result[0]:result).output.find(chunk=>chunk.type==='chunk')?.code;
if(!script)throw new Error('No native gift bundle was produced');
const data = async name => 'data:image/webp;base64,'+ (await readFile('assets/rewards/'+name+'.webp')).toString('base64');
const art = {gift:await data('gift-rest'),sprite:await data('gift-unboxing-sprite'),en:await data('voucher-en'),ta:await data('voucher-ta'),hi:await data('voucher-hi')};
await writeFile('src/rewards/native-scene.generated.ts',
  '// Generated offline scene. Rebuild with node tools/reward/build-native.mjs.\nexport const bundle = '+JSON.stringify(script)+';\nexport const art = '+JSON.stringify(art)+' as const;\n');
