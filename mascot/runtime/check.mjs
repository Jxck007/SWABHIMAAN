import Rive from '@rive-app/canvas-advanced-single';
import { readFile } from 'node:fs/promises';

// Logic-only check: assets are intentionally not decoded in Node. This loads
// the actual exported .riv with the official WASM runtime but cannot verify pixels.
const [filePath, machineName, triggerName = 'Wave', stateProperty = 'state'] = process.argv.slice(2);
if (!filePath) { console.error('Usage: node check.mjs <file.riv> [machine] [trigger] [state-property]'); process.exit(2); }
try {
  const rive = await Rive();
  const loader = new rive.CustomFileAssetLoader({ loadContents: () => true });
  const file = await rive.load(await readFile(filePath), loader, false);
  const art = file.defaultArtboard();
  const names = Array.from({length: art.animationCount()}, (_, i) => art.animationByIndex(i).name);
  const machines = Array.from({length: art.stateMachineCount()}, (_, i) => art.stateMachineByIndex(i).name);
  const result = { file: filePath, artboard: art.name, artboardCount: file.artboardCount(), animations: names, stateMachines: machines, embeddedAssetsDecoded: false };
  if (machineName) {
    if (!machines.includes(machineName)) throw new Error(`Missing state machine: ${machineName}`);
    const sm = new rive.StateMachineInstance(art.stateMachineByName(machineName), art);
    const vm = file.defaultArtboardViewModel(art);
    if (!vm) throw new Error('No default view model');
    const instance = vm.defaultInstance();
    sm.bindViewModelInstance(instance);
    const state = instance.string(stateProperty);
    const trigger = instance.trigger(triggerName);
    if (!state || !trigger) throw new Error(`Missing view model state ${stateProperty} or trigger ${triggerName}`);
    const tick = n => { for (let i = 0; i < n; i++) { sm.advanceAndApply(1 / 60); art.advance(1 / 60); } };
    tick(2); const before = state.value;
    trigger.trigger(); tick(5); const during = state.value;
    tick(150); const after = state.value;
    result.transition = { before, during, after };
    if (before !== 'Idle' || during !== 'Wave' || after !== 'Idle') throw new Error(`Unexpected transition: ${JSON.stringify(result.transition)}`);
    sm.delete();
  }
  console.log(JSON.stringify(result, null, 2));
  art.delete(); file.delete(); loader.delete();
} catch (err) { console.error(`Runtime check failed: ${err.message}`); process.exitCode = 1; }
