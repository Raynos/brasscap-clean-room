import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const dir = mkdtempSync(resolve(tmpdir(), 'brasscap-rapier-'));
const files = ['physics/step', 'physics/stride', 'physics/fence', 'physics/way-on', 'story/gaps'].map(f => 'src/' + f + '.test.ts');
for (const name of ['stock', 'trimmed']) {
  const args = ['node_modules/vitest/vitest.mjs', 'run', '--config', 'tools/rapier/compare.config.mjs', '--dir', 'src', '--maxWorkers=2', ...files];
  const run = spawnSync(process.execPath, args, {
    env: { ...process.env, PHYSICS_BUILD: name, PHYSICS_RESULTS: dir }, stdio: 'inherit',
  });
  // Compare even on a red test, but keep the failing exit status.
  if (run.status !== 0) process.exitCode = 1;
}
for (const file of files) {
  const result = name => readFileSync(resolve(dir, basename(file) + '.' + name), 'utf8').trim();
  const stock = result('stock');
  if (stock !== result('trimmed')) throw Error('Different physics results for ' + file);
  console.log('Matched', file, stock);
}
