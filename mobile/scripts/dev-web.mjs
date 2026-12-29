import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mobileDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const growerDir = path.resolve(mobileDir, '..', 'grower');
const services = [
  {
    name: 'Grower dashboard',
    cwd: growerDir,
    script: path.join(growerDir, 'node_modules', 'vite', 'bin', 'vite.js'),
    args: ['--host', '0.0.0.0', '--port', '3000', '--strictPort'],
  },
  {
    name: 'Mobile web app',
    cwd: mobileDir,
    script: path.join(mobileDir, 'node_modules', 'expo', 'bin', 'cli'),
    args: ['start', '--web'],
  },
];

const devEnv = process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1'
  ? {
      ...process.env,
      EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW: process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW ?? '1',
      EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE: process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE ?? 'approved',
      EXPO_PUBLIC_SWABHIMAAN_BUSINESS_TEST_FIXTURE: process.env.EXPO_PUBLIC_SWABHIMAAN_BUSINESS_TEST_FIXTURE ?? 'approved',
    }
  : process.env;

const children = services.map(({ cwd, script, args }) =>
  spawn(process.execPath, [script, ...args], { cwd, stdio: 'inherit', env: devEnv })
);
let stopping = false;
let exitCode = 0;
let remaining = children.length;

function stop(code) {
  if (stopping) return;
  stopping = true;
  exitCode = code;
  for (const child of children) {
    if (child.exitCode === null) child.kill();
  }
}

for (let index = 0; index < children.length; index += 1) {
  const child = children[index];
  child.on('error', (error) => {
    console.error(`${services[index].name} failed to start:`, error);
    stop(1);
  });
  child.on('close', (code) => {
    remaining -= 1;
    if (!stopping) stop(code ?? 1);
    if (remaining === 0) process.exitCode = exitCode;
  });
}

process.on('SIGINT', () => stop(130));
process.on('SIGTERM', () => stop(143));
