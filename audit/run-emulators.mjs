import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { localEndpoint } from './tests/firebase-emulator.mjs';

for (const name of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST']) {
  localEndpoint(name);
}
if (process.env.GCLOUD_PROJECT && process.env.GCLOUD_PROJECT !== 'demo-nevera-verification') {
  throw new Error('Requires the local demo project');
}

// This suite must run before other suites populate the local catalog.
const first = 'catalog.emulator.test.mjs';
const remaining = readdirSync('audit/tests').filter(n => n.endsWith('.emulator.test.mjs') && n !== first);
for (const names of [[first], remaining]) {
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=spec', '--test-concurrency=1',
    ...names.map(name => 'audit/tests/' + name)], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = 1;
}
