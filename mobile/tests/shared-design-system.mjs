import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { colors, darkColors, size, motion } from '../src/ui/tokens.ts';
import { resolveTradingMode } from '../src/onboarding/trading-mode.ts';
const {design,quality}=JSON.parse(readFileSync(new URL('../../docs/design-system.json',import.meta.url)));
for (const [name,value] of Object.entries(colors)) assert.equal(value.toUpperCase(),design.colors[name].toUpperCase(),name);
assert.deepEqual(Object.keys(darkColors).sort(), Object.keys(colors).sort());
assert.deepEqual(darkColors, design.colorsDark);
assert.equal(size.touch,quality.touchTargetDp);
assert.equal(size.action,quality.actionMinHeightDp);
assert.equal(size.settingsRow,quality.settingsRowMinHeightDp);
assert.equal(size.contentMax,quality.onboardingMaxWidthDp);
assert.equal(motion.cardFlip,360);
const css=readFileSync(new URL('../../grower/src/index.css',import.meta.url),'utf8');
for(const [name,value] of Object.entries({'primary':colors.primary,'background':colors.canvas,'on-surface':colors.text,'on-surface-variant':colors.secondary,'secondary-container':colors.primarySoft,'outline':colors.controlBorder,'outline-variant':colors.border,'focus':colors.focus,'error':colors.danger,'error-container':colors.dangerSoft})) assert.match(css,new RegExp('--color-'+name+': '+value+';','i'));
assert.match(css,/@font-face[^}]+Noto Sans Tamil/);
assert.match(css,/@font-face[^}]+Noto Sans Devanagari/);
for(const mode of ['buyer','grower','invalid',null,undefined]){
  assert.equal(resolveTradingMode('buyer',mode),'buyer');
  assert.equal(resolveTradingMode('grower',mode),'grower');
  assert.equal(resolveTradingMode('both',mode),mode==='grower'?'grower':'buyer');
}
console.log('PASS Harvest Ledger token consistency, offline script fonts, touch sizes and both-role migration invariants');
