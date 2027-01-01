import assert from 'node:assert/strict';
import { lightColors, darkColors } from '../src/ui/tokens.ts';

function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map(channel => Number.parseInt(channel, 16) / 255);
  const linear = channels.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

const pairs = [
  ...['text', 'secondary'].flatMap(text => ['canvas', 'surface', 'surfaceRaised', 'primarySoft'].map(surface => [text, surface, 4.5])),
  ['onPrimary', 'primary', 4.5], ['onAction', 'action', 4.5], ['onDanger', 'danger', 4.5],
  ['danger', 'surface', 4.5], ['danger', 'dangerSoft', 4.5],
  ['controlBorder', 'surface', 3], ['focus', 'surface', 3],
];

const results = pairs.map(([foreground, background, minimum]) => {
  const ratios = [lightColors, darkColors].map(palette => {
    const a = luminance(palette[foreground]);
    const b = luminance(palette[background]);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert.ok(ratio >= minimum, `${foreground} on ${background} is ${ratio.toFixed(2)}:1`);
    return ratio.toFixed(2);
  });
  return { pair: `${foreground} on ${background}`, light: ratios[0], dark: ratios[1], minimum };
});
console.table(results);
