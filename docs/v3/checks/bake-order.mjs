// node docs/v3/checks/bake-order.mjs — no existing bake or output directory required.
import { execFileSync } from 'node:child_process';
import { strictEqual } from 'node:assert';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
function sample(threads) {
  const output = execFileSync(process.execPath, ['--import', 'tsx', 'tools/bake/bake.ts', '--check-region'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, BAKE_THREADS: String(threads) },
  });
  const digest = output.match(/^\[sample\] ([a-f0-9]{64})$/m)?.[1];
  if (!digest) throw new Error(output);
  console.log(threads, 'workers', digest);
  return digest;
}
strictEqual(sample(1), sample(4), 'Terrain depends on worker scheduling');
